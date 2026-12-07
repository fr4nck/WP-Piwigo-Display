(function (hooks, compose, element, blockEditor, components, i18n) {
    'use strict';

    var addFilter = hooks.addFilter;
    var createHigherOrderComponent = compose.createHigherOrderComponent;
    var createElement = element.createElement;
    var Fragment = element.Fragment;
    var useState = element.useState;
    var useEffect = element.useEffect;
    var InspectorControls = blockEditor.InspectorControls;
    var PanelBody = components.PanelBody;
    var SelectControl = components.SelectControl;
    var TextControl = components.TextControl;
    var Button = components.Button;
    var Spinner = components.Spinner;
    var Notice = components.Notice;
    var __ = i18n.__;

    var albumCache = null;
    var albumRequest = null;
    var albumRequestGeneration = 0;
    var albumSubscribers = [];

    function publishAlbums(albums, initiatingPicker) {
        albumSubscribers.slice().forEach(function (subscriber) {
            // The initiating picker owns its request lifecycle: when it closes,
            // only its own requestId may authorize a local state update.
            if (subscriber.owner !== initiatingPicker) subscriber.notify(albums);
        });
    }

    function loadAlbums(forceReload, initiatingPicker) {
        if (forceReload) {
            albumCache = null;
            albumRequest = null;
            albumRequestGeneration += 1;
        }
        if (albumCache) {
            return Promise.resolve(albumCache);
        }
        if (albumRequest) {
            return albumRequest;
        }
        if (!window.WPDAlbumPickerConfig) {
            return Promise.reject(new Error(__('Configuration du sélecteur d’albums introuvable.', 'wp-piwigo-display')));
        }

        var data = new window.FormData();
        data.append('action', 'wpd_get_albums');
        data.append('nonce', window.WPDAlbumPickerConfig.nonce);

        var generation = albumRequestGeneration;
        var request = window.fetch(window.WPDAlbumPickerConfig.ajaxUrl, {
            method: 'POST',
            credentials: 'same-origin',
            body: data
        }).then(function (response) {
            return response.json().catch(function () { return null; }).then(function (data) {
                if (!response.ok || !data || !data.success) {
                    var message = data && data.data && data.data.message;
                    throw new Error(typeof message === 'string' && message ? message : __('Impossible de charger les albums.', 'wp-piwigo-display'));
                }
                return data;
            });
        }).then(function (response) {
            var albums = response.data && response.data.albums;
            if (!Array.isArray(albums) || albums.some(function (album) {
                return !album || typeof album !== 'object' || !album.id;
            })) {
                throw new Error(__('Liste des albums Piwigo invalide.', 'wp-piwigo-display'));
            }
            // A late response must never roll back a newer refresh, even in
            // another Gutenberg block that initiated the newer request.
            if (generation !== albumRequestGeneration) return null;
            albumCache = albums;
            publishAlbums(albums, initiatingPicker);
            return albums;
        }).catch(function (exception) {
            if (generation !== albumRequestGeneration) return null;
            throw exception;
        }).finally(function () {
            if (albumRequest === request) albumRequest = null;
        });

        albumRequest = request;
        return request;
    }

    function privacyStatus(album) {
        if (!album || album.serviceAccount !== true) return 'public';
        return album.privacyStatus === 'public' || album.privacyStatus === 'private'
            ? album.privacyStatus : 'unknown';
    }

    function selectedAlbumId(value, albums) {
        var entered = String(value || '').trim();
        if (/^[0-9]+$/.test(entered)) return entered;
        if (!entered) return '';

        // PHP resolves names and paths case-insensitively, but uses Piwigo's
        // category order. The picker may display a different sorted order:
        // never highlight an arbitrary album when several names match.
        var wantedPath = entered.replace(/^\/+|\/+$/g, '').toLocaleLowerCase();
        var matchingIds = {};
        albums.forEach(function (album) {
            var id = String(album.id || '');
            var name = String(album.name || '').toLocaleLowerCase();
            var path = String(album.path || '').replace(/^\/+|\/+$/g, '').toLocaleLowerCase();
            if (name === entered.toLocaleLowerCase() || (path && path === wantedPath)) {
                if (id) matchingIds[id] = true;
            }
        });
        var ids = Object.keys(matchingIds);
        return ids.length === 1 ? ids[0] : '';
    }

    function AlbumPicker(props) {
        var state = useState(false);
        var open = state[0];
        var setOpen = state[1];
        var albumsState = useState(albumCache || []);
        var albums = albumsState[0];
        var setAlbums = albumsState[1];
        var loadingState = useState(false);
        var loading = loadingState[0];
        var setLoading = loadingState[1];
        var errorState = useState('');
        var error = errorState[0];
        var setError = errorState[1];
        var searchState = useState('');
        var search = searchState[0];
        var setSearch = searchState[1];
        var expandedState = useState({});
        var expanded = expandedState[0];
        var setExpanded = expandedState[1];
        var selectedState = useState(String(props.value || ''));
        var selectedId = selectedState[0];
        var setSelectedId = selectedState[1];
        var consentState = useState('');
        var pendingPrivateId = consentState[0];
        var setPendingPrivateId = consentState[1];
        var latestRequest = element.useRef(0);

        // Undo/redo and manual edits can update albumId outside this picker.
        useEffect(function () {
            setSelectedId(String(props.value || ''));
            setPendingPrivateId('');
        }, [props.value]);

        // One block's refresh must update every mounted picker. The shared
        // cache alone is insufficient: each picker owns its React album state.
        useEffect(function () {
            var active = true;
            var onAlbums = function (items) {
                if (!active) return;
                // A newer refresh in another block supersedes this picker's
                // pending request, spinner and previously displayed errors.
                latestRequest.current += 1;
                setPendingPrivateId('');
                setAlbums(items);
                setLoading(false);
                setError('');
            };
            var subscription = { owner: latestRequest, notify: onAlbums };
            albumSubscribers.push(subscription);
            if (albumCache) onAlbums(albumCache);
            return function () {
                active = false;
                albumSubscribers = albumSubscribers.filter(function (item) { return item !== subscription; });
                latestRequest.current += 1;
            };
        }, []);

        function requestAlbums(forceReload) {
            setPendingPrivateId('');
            var requestId = ++latestRequest.current;
            setLoading(true);
            setError('');
            loadAlbums(forceReload, latestRequest).then(function (items) {
                if (items && latestRequest.current === requestId) setAlbums(items);
            }).catch(function (exception) {
                if (latestRequest.current === requestId) {
                    setError(exception.message || __('Impossible de charger les albums.', 'wp-piwigo-display'));
                }
            }).finally(function () {
                if (latestRequest.current === requestId) setLoading(false);
            });
        }

        function togglePicker() {
            if (open) {
                latestRequest.current += 1;
                setLoading(false);
                setError('');
                setPendingPrivateId('');
                setOpen(false);
                return;
            }
            setOpen(true);
            setError('');
            if (albumCache) {
                setAlbums(albumCache);
                setLoading(false);
                return;
            }
            if (albums.length) {
                setLoading(false);
                return;
            }
            requestAlbums(false);
        }

        var query = String(search || '').toLocaleLowerCase();
        var childrenByParent = {};
        var searchVisible = {};
        var hierarchy = [];

        albums.forEach(function (album) {
            var depth = Number(album.depth || 0);
            hierarchy[depth] = String(album.id);
            hierarchy.length = depth + 1;
            album.parentId = album.parentId || (depth > 0 ? hierarchy[depth - 1] : 0);
            album.pathIds = album.pathIds || hierarchy.slice(0);
            var parentId = String(album.parentId || 0);
            if (!childrenByParent[parentId]) {
                childrenByParent[parentId] = [];
            }
            childrenByParent[parentId].push(album);
            if (query && String(album.path || album.name || '').toLocaleLowerCase().indexOf(query) !== -1) {
                album.pathIds.forEach(function (id) {
                    searchVisible[String(id)] = true;
                });
            }
        });

        function branchIsVisible(album) {
            var ids = album.pathIds || [album.id];
            var lastAncestor = Math.max(0, ids.length - 1);
            for (var index = 0; index < lastAncestor; index += 1) {
                if (!expanded[String(ids[index])]) {
                    return false;
                }
            }
            return true;
        }

        var visibleAlbums = albums.filter(function (album) {
            if (query) {
                return !!searchVisible[String(album.id)];
            }
            return Number(album.depth || 0) === 0 || branchIsVisible(album);
        });

        var children = [
            createElement(TextControl, {
                key: 'manual',
                label: __('Album', 'wp-piwigo-display'),
                value: props.value || '',
                help: __('Identifiant, nom ou chemin. La saisie manuelle reste disponible.', 'wp-piwigo-display'),
                onChange: function (value) {
                    setSelectedId(String(value || ''));
                    setPendingPrivateId('');
                    props.onChange(value);
                }
            }),
            createElement(Button, {
                key: 'button',
                variant: 'secondary',
                onClick: togglePicker,
                'aria-expanded': open
            }, open ? __('Fermer la liste', 'wp-piwigo-display') : __('Choisir dans Piwigo', 'wp-piwigo-display'))
        ];

        if (open) {
            children.push(createElement(Button, {
                key: 'refresh',
                variant: 'secondary',
                disabled: loading,
                onClick: function () { requestAlbums(true); }
            }, __('Actualiser la liste des albums', 'wp-piwigo-display')));

            if (loading) {
                children.push(createElement('div', { key: 'loading', style: { marginTop: '12px' } }, createElement(Spinner)));
            } else if (error) {
                children.push(createElement(Notice, { key: 'error', status: 'error', isDismissible: false }, error));
            } else {
                children.push(createElement(TextControl, {
                    key: 'search',
                    label: __('Rechercher un album', 'wp-piwigo-display'),
                    value: search,
                    onChange: setSearch
                }));

                children.push(createElement('div', {
                    key: 'list',
                    role: 'tree',
                    style: { maxHeight: '320px', overflowY: 'auto', border: '1px solid #dcdcde', marginTop: '8px' }
                }, visibleAlbums.length ? visibleAlbums.map(function (album) {
                    var id = String(album.id);
                    var hasChildren = !!(childrenByParent[id] && childrenByParent[id].length);
                    var isExpanded = query ? true : !!expanded[id];
                    var isSelected = selectedAlbumId(selectedId, albums) === id;
                    var privacy = privacyStatus(album);

                    return createElement('div', {
                        key: id,
                        role: 'treeitem',
                        'aria-level': Number(album.depth || 0) + 1,
                        'aria-expanded': hasChildren ? isExpanded : undefined,
                        'aria-selected': isSelected,
                        style: {
                            display: 'grid',
                            gridTemplateColumns: '28px minmax(0, 1fr) auto',
                            gap: '6px',
                            alignItems: 'center',
                            padding: '6px 6px 6px ' + (6 + (Number(album.depth) || 0) * 16) + 'px',
                            borderBottom: '1px solid #f0f0f1',
                            background: isSelected ? '#e7f3ff' : 'transparent'
                        }
                    },
                    createElement(Button, {
                        variant: 'tertiary',
                        disabled: !hasChildren,
                        icon: hasChildren ? (isExpanded ? 'arrow-down-alt2' : 'arrow-right-alt2') : undefined,
                        label: isExpanded ? __('Fermer les sous-albums', 'wp-piwigo-display') : __('Ouvrir les sous-albums', 'wp-piwigo-display'),
                        'aria-expanded': hasChildren ? isExpanded : undefined,
                        onClick: function () {
                            var next = Object.assign({}, expanded);
                            next[id] = !next[id];
                            setExpanded(next);
                        }
                    }),
                    createElement(Button, {
                        variant: 'tertiary',
                        onClick: function () {
                            setSelectedId(id);
                        },
                        style: { justifyContent: 'flex-start', textAlign: 'left', minWidth: 0 }
                    },
                    createElement('span', null, album.name),
                    createElement('small', { style: { marginLeft: '8px', color: '#646970' } }, '#' + album.id + (album.images ? ' · ' + album.images : ''))),
                    createElement(Button, {
                        variant: 'secondary',
                        size: 'small',
                        'aria-label': __('Choisir cet album', 'wp-piwigo-display') + ' : ' + album.name,
                        disabled: privacy === 'unknown',
                        onClick: function () {
                            if (privacy === 'private') {
                                setPendingPrivateId(id);
                                return;
                            }
                            if (privacy !== 'public') return;
                            setPendingPrivateId('');
                            setSelectedId(id);
                            props.onChange(id);
                        }
                    }, __('Valider', 'wp-piwigo-display')),
                    privacy === 'private' && pendingPrivateId === id ? createElement('div', {
                        role: 'alert',
                        style: { gridColumn: '1 / -1', padding: '10px', borderLeft: '4px solid #dba617', background: '#fff8df' }
                    },
                    createElement('p', null, __('Cet album est privé dans Piwigo. Sa sélection peut rendre ses images visibles sur une page WordPress publique. Confirmer ?', 'wp-piwigo-display')),
                    createElement(Button, {
                        variant: 'primary',
                        onClick: function () {
                            setPendingPrivateId('');
                            setSelectedId(id);
                            props.onChange(id);
                        }
                    }, __('Confirmer la sélection de cet album privé', 'wp-piwigo-display')),
                    createElement(Button, {
                        variant: 'tertiary',
                        onClick: function () { setPendingPrivateId(''); }
                    }, __('Annuler', 'wp-piwigo-display'))) : null,
                    privacy === 'unknown' ? createElement('p', {
                        role: 'alert',
                        style: { gridColumn: '1 / -1', margin: 0 }
                    }, __('Impossible de vérifier si cet album est public. Validation depuis la liste bloquée ; la saisie manuelle de son ID reste disponible.', 'wp-piwigo-display')) : null);
                }) : createElement('p', { style: { padding: '12px', margin: 0 } }, __('Aucun album trouvé.', 'wp-piwigo-display'))));
            }
        }

        return createElement('div', null, children);
    }

    var withParityControls = createHigherOrderComponent(function (BlockEdit) {
        return function (props) {
            if (props.name !== 'wp-piwigo-display/gallery') {
                return createElement(BlockEdit, props);
            }

            var attributes = props.attributes || {};
            var setAttributes = props.setAttributes;

            return createElement(
                Fragment,
                null,
                createElement(BlockEdit, props),
                createElement(
                    InspectorControls,
                    null,
                    createElement(
                        PanelBody,
                        {
                            title: __('Album Piwigo', 'wp-piwigo-display'),
                            initialOpen: true
                        },
                        createElement(AlbumPicker, {
                            value: attributes.albumId || '',
                            onChange: function (value) {
                                setAttributes({ albumId: value });
                            }
                        })
                    ),
                    createElement(
                        PanelBody,
                        {
                            title: __('Options avancées Piwigo', 'wp-piwigo-display'),
                            initialOpen: false
                        },
                        createElement(SelectControl, {
                            label: __('Preset', 'wp-piwigo-display'),
                            value: attributes.preset || '',
                            options: [
                                { label: __('Aucun', 'wp-piwigo-display'), value: '' },
                                { label: __('Slider', 'wp-piwigo-display'), value: 'slider' },
                                { label: __('Actualités', 'wp-piwigo-display'), value: 'actualites' }
                            ],
                            onChange: function (value) {
                                setAttributes({ preset: value });
                            }
                        }),
                        createElement(TextControl, {
                            label: __('URL Piwigo spécifique', 'wp-piwigo-display'),
                            type: 'url',
                            value: attributes.piwigoUrl || '',
                            help: __('Laissez vide pour utiliser l’URL configurée dans les réglages du plugin.', 'wp-piwigo-display'),
                            onChange: function (value) {
                                setAttributes({ piwigoUrl: value });
                            }
                        })
                    )
                )
            );
        };
    }, 'withWpdParityControls');

    addFilter('editor.BlockEdit', 'wp-piwigo-display/gutenberg-parity', withParityControls);
})(window.wp.hooks, window.wp.compose, window.wp.element, window.wp.blockEditor, window.wp.components, window.wp.i18n);
