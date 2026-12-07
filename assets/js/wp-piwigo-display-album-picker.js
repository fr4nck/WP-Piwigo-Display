(function ($) {
    'use strict';

    var cache = null;
    var pending = null;
    var requestGeneration = 0;
    var pickerSequence = 0;

    function labels() {
        return (window.WPDAlbumPickerConfig && WPDAlbumPickerConfig.labels) || {};
    }

    function privacyStatus(album) {
        if (!album || album.serviceAccount !== true) return 'public';
        return album.privacyStatus === 'public' || album.privacyStatus === 'private'
            ? album.privacyStatus : 'unknown';
    }

    function formatError(error, status) {
        if (typeof error === 'string' && error.trim()) return error;
        var response = error && error.responseJSON;
        var data = response && response.data;
        if (data && typeof data.message === 'string' && data.message.trim()) return data.message;
        var fallback = labels().error || 'Impossible de charger les albums.';
        if (status === 'parsererror') return fallback + ' (Réponse JSON invalide.)';
        if (error && typeof error.status === 'number' && error.status > 0) return fallback + ' (HTTP ' + error.status + '.)';
        return fallback;
    }

    function loadAlbums(forceReload) {
        if (forceReload) {
            // Keep the last usable list until a fresh response succeeds.
            pending = null;
            requestGeneration += 1;
        }
        if (!forceReload && cache) return $.Deferred().resolve(cache).promise();
        if (pending) return pending;
        var generation = requestGeneration;
        var request = $.ajax({
            url: WPDAlbumPickerConfig.ajaxUrl,
            method: 'POST',
            dataType: 'json',
            data: { action: 'wpd_get_albums', nonce: WPDAlbumPickerConfig.nonce }
        }).then(function (response) {
            if (!response || !response.success) {
                return $.Deferred().reject(response && response.data && response.data.message).promise();
            }
            var albums = response.data && response.data.albums;
            if (!Array.isArray(albums) || albums.some(function (album) {
                return !album || typeof album !== 'object' || !album.id;
            })) {
                return $.Deferred().reject(labels().error || 'Impossible de charger les albums.').promise();
            }
            if (generation === requestGeneration) cache = albums;
            return albums;
        });
        pending = request;
        request.always(function () {
            if (pending === request) pending = null;
        });
        return request;
    }

    function render($picker, albums, input, onRefresh, searchQuery, preselectedId, focusSearch) {
        var l = labels();
        var expanded = {};
        var enteredValue = String($(input).val() || '');
        var selectedId = preselectedId ? String(preselectedId) : enteredValue;
        if (!preselectedId && /^#[0-9]+$/.test(selectedId)) {
            var namedAlbum = albums.filter(function (album) { return String(album.name) === enteredValue; })[0];
            // A #number is a literal name until the user explicitly validates a listed ID.
            selectedId = namedAlbum ? String(namedAlbum.id) : '';
        }
        var childrenByParent = {};
        var hierarchy = [];
        var pickerId = $picker.attr('id');

        albums.forEach(function (album) {
            var id = String(album.id);
            var depth = Number(album.depth || 0);
            hierarchy[depth] = id;
            hierarchy.length = depth + 1;
            album.parentId = album.parentId || (depth > 0 ? hierarchy[depth - 1] : 0);
            album.pathIds = album.pathIds || hierarchy.slice(0);
            var parentId = String(album.parentId || 0);
            if (!childrenByParent[parentId]) childrenByParent[parentId] = [];
            childrenByParent[parentId].push(album);
        });

        $picker.empty().removeAttr('hidden').attr({
            role: 'region',
            'aria-label': l.picker || 'Sélecteur d’albums Piwigo'
        });

        var searchId = pickerId + '-search';
        var statusId = pickerId + '-status';
        var listId = pickerId + '-list';
        var $searchLabel = $('<label class="screen-reader-text"></label>')
            .attr('for', searchId)
            .text(l.search || 'Rechercher un album…');
        var $search = $('<input type="search" class="wpd-album-search">')
            .attr({
                id: searchId,
                placeholder: l.search || 'Rechercher un album…',
                'aria-controls': listId,
                autocomplete: 'off'
            });
        var $refresh = $('<button type="button" class="button wpd-album-refresh"></button>')
            .text(l.refresh || 'Actualiser la liste des albums');
        $refresh.on('click', function () { onRefresh($search.val(), selectedId); });
        var $status = $('<p class="screen-reader-text wpd-album-status" role="status" aria-live="polite"></p>')
            .attr('id', statusId);
        var $list = $('<div class="wpd-album-list" role="tree"></div>')
            .attr({
                id: listId,
                'aria-label': l.results || 'Résultats des albums',
                'aria-describedby': statusId
            });
        $picker.append($searchLabel, $search, $refresh, $status, $list);

        function confirmAlbum(album) {
            selectedId = String(album.id);
            $(input).val(selectedId);
            var inputElement = $(input).get(0);
            if (inputElement) {
                inputElement.dispatchEvent(new Event('input', { bubbles: true }));
                inputElement.dispatchEvent(new Event('change', { bubbles: true }));
            }
            draw($search.val());
            $(input).trigger('focus');
        }

        function matchingIds(query) {
            var visible = {};
            if (!query) return visible;
            albums.forEach(function (album) {
                if (String(album.path || album.name).toLocaleLowerCase().indexOf(query) === -1) return;
                var ids = album.pathIds || [album.id];
                ids.forEach(function (id) { visible[String(id)] = true; });
            });
            return visible;
        }

        function branchIsVisible(album) {
            var ids = album.pathIds || [album.id];
            var lastAncestor = Math.max(0, ids.length - 1);
            for (var index = 0; index < lastAncestor; index += 1) {
                if (!expanded[String(ids[index])]) return false;
            }
            return true;
        }

        function focusRelative(current, direction) {
            var $buttons = $list.find('.wpd-album-name:visible');
            var index = $buttons.index(current);
            if (!$buttons.length || index < 0) return;
            var next = Math.max(0, Math.min($buttons.length - 1, index + direction));
            $buttons.eq(next).trigger('focus');
        }

        function draw(query, restoreFocusId) {
            query = String(query || '').toLocaleLowerCase();
            var searchVisible = matchingIds(query);
            $list.empty();
            var count = 0;

            albums.forEach(function (album) {
                var id = String(album.id);
                var hasChildren = !!(childrenByParent[id] && childrenByParent[id].length);
                var branchExpanded = query ? true : !!expanded[id];
                var visible = query ? !!searchVisible[id] : (Number(album.depth || 0) === 0 || branchIsVisible(album));
                if (!visible) return;
                count += 1;

                var rowId = pickerId + '-album-' + id;
                var $row = $('<div class="wpd-album-row" role="treeitem"></div>');
                $row.css('--wpd-depth', album.depth || 0).attr({
                    id: rowId,
                    'aria-level': Number(album.depth || 0) + 1,
                    'aria-selected': selectedId === id ? 'true' : 'false'
                });
                if (hasChildren) $row.attr('aria-expanded', branchExpanded ? 'true' : 'false');
                if (selectedId === id) $row.addClass('is-selected');

                var $toggle = $('<button type="button" class="wpd-album-toggle"></button>');
                if (hasChildren) {
                    $toggle.attr({
                        'aria-label': (branchExpanded ? (l.closeChildren || 'Fermer les sous-albums de') : (l.openChildren || 'Ouvrir les sous-albums de')) + ' ' + album.name,
                        'aria-expanded': branchExpanded ? 'true' : 'false'
                    });
                    $toggle.append($('<span class="dashicons" aria-hidden="true"></span>').addClass(branchExpanded ? 'dashicons-arrow-down-alt2' : 'dashicons-arrow-right-alt2'));
                    $toggle.on('click', function () {
                        expanded[id] = !expanded[id];
                        draw($search.val());
                        $list.find('#' + rowId + ' .wpd-album-toggle').trigger('focus');
                    });
                } else {
                    $toggle.attr({ 'aria-hidden': 'true', tabindex: '-1' }).prop('disabled', true);
                }

                var $name = $('<button type="button" class="wpd-album-name"></button>')
                    .attr({
                        'data-album-id': id,
                        'aria-label': album.name + ', #' + album.id
                    })
                    .text(album.name);
                $name.on('click', function () {
                    selectedId = id;
                    draw($search.val(), id);
                }).on('keydown', function (event) {
                    if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        focusRelative(this, 1);
                    } else if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        focusRelative(this, -1);
                    } else if (event.key === 'Home') {
                        event.preventDefault();
                        $list.find('.wpd-album-name:visible').first().trigger('focus');
                    } else if (event.key === 'End') {
                        event.preventDefault();
                        $list.find('.wpd-album-name:visible').last().trigger('focus');
                    }
                });

                var privacy = privacyStatus(album);
                var privacyText = privacy === 'private' ? ' · ' + (l.privateLabel || 'Privé') :
                    privacy === 'unknown' ? ' · ' + (l.unknownLabel || 'Visibilité inconnue') : '';
                var $meta = $('<span class="wpd-album-option-meta"></span>')
                    .text('#' + album.id + (album.images ? ' · ' + album.images : '') + privacyText);
                var $confirm = $('<button type="button" class="button button-small wpd-album-confirm"></button>')
                    .attr('aria-label', (l.choose || 'Choisir cet album') + ' : ' + album.name)
                    .text(l.validate || 'Valider');
                var warningShown = false;
                $confirm.on('click', function () {
                    if (privacy === 'public') {
                        confirmAlbum(album);
                        return;
                    }
                    if (warningShown) return;
                    warningShown = true;

                    var $warning = $('<div class="wpd-album-private-warning" role="alert"></div>')
                        .append($('<p></p>').text(privacy === 'private'
                            ? (l.privateWarning || 'Cet album privé peut rendre ses images visibles sur une page publique. Confirmer ?')
                            : (l.unknownWarning || 'Confidentialité non vérifiable : sélection bloquée. Saisissez explicitement un ID pour continuer.')));
                    if (privacy === 'private') {
                        var $accept = $('<button type="button" class="button button-primary wpd-album-private-accept"></button>')
                            .text(l.privateConfirm || 'Confirmer la sélection de cet album privé');
                        $accept.on('click', function () {
                            if (!$picker.attr('hidden')) confirmAlbum(album);
                        });
                        var $cancel = $('<button type="button" class="button wpd-album-private-cancel"></button>')
                            .text(l.cancelPrivate || 'Annuler');
                        $cancel.on('click', function () { draw($search.val(), id); });
                        $warning.append($accept, $cancel);
                    }
                    $row.append($warning);
                });

                $row.append($toggle, $name, $meta, $confirm);
                $list.append($row);
            });

            if (!count) {
                $list.append($('<p class="wpd-album-empty"></p>').text(l.empty || 'Aucun album trouvé.'));
            }

            $status.text(count + ' ' + (count > 1 ? (l.pluralCount || 'albums affichés.') : (l.singularCount || 'album affiché.')));
            if (restoreFocusId) {
                $list.find('.wpd-album-name[data-album-id="' + restoreFocusId + '"]').trigger('focus');
            }
        }

        $search.on('input', function () { draw(this.value); });
        $search.val(searchQuery || '');
        draw($search.val());
        if (focusSearch) $search.trigger('focus');
    }

    function attach(root, input) {
        var $root = $(root);
        var $input = $(input);
        if (!$root.length || !$input.length || $root.data('wpd-picker-ready')) return;
        $root.data('wpd-picker-ready', true);
        var $button = $root.find('.wpd-browse-albums');
        var $picker = $root.find('.wpd-album-picker');
        var pickerId = $picker.attr('id');
        var activeRequest = 0;

        if (!pickerId) {
            pickerSequence += 1;
            pickerId = 'wpd-album-picker-' + pickerSequence;
            $picker.attr('id', pickerId);
        }

        function closePicker(restoreFocus) {
            if ($picker.attr('hidden')) return;
            activeRequest += 1;
            $picker.attr('hidden', 'hidden').empty();
            $button.attr('aria-expanded', 'false');
            if (restoreFocus) $button.trigger('focus');
        }

        $button.attr({
            'aria-controls': pickerId,
            'aria-expanded': 'false',
            'aria-haspopup': 'dialog'
        });

        function mayMoveFocus() {
            var active = document.activeElement;
            if (!active || active === document.body) return true;
            var pickerElement = typeof $picker.get === 'function' ? $picker.get(0) : null;
            var buttonElement = typeof $button.get === 'function' ? $button.get(0) : null;
            return active === buttonElement || !!(pickerElement && typeof pickerElement.contains === 'function' && pickerElement.contains(active));
        }

        function showPicker(forceReload, searchQuery, preselectedId) {
            $button.attr('aria-expanded', 'true');
            var $loading = $('<p class="wpd-album-loading" tabindex="-1"></p>')
                .text(labels().loading || 'Chargement des albums…');
            $picker.removeAttr('hidden').attr({ role: 'status', 'aria-live': 'polite' })
                .html($loading);
            if (mayMoveFocus()) $loading.trigger('focus');
            var requestId = ++activeRequest;
            loadAlbums(forceReload).done(function (albums) {
                if (requestId !== activeRequest || $picker.attr('hidden')) return;
                render($picker, albums, $input, function (query, selected) {
                    showPicker(true, query, selected);
                }, searchQuery, preselectedId, mayMoveFocus());
            }).fail(function (error, status) {
                    if (requestId !== activeRequest || $picker.attr('hidden')) return;
                    var $retry = $('<button type="button" class="button wpd-album-refresh"></button>')
                        .text(labels().refresh || 'Actualiser la liste des albums');
                    $retry.on('click', function () { showPicker(true, searchQuery, preselectedId); });
                    $picker.removeAttr('hidden').attr({ role: 'alert', 'aria-live': 'assertive' })
                        .html($('<p class="notice notice-error inline"></p>').text(formatError(error, status)))
                        .append($retry);
                    if (mayMoveFocus()) $retry.trigger('focus');
                });
        }

        $button.on('click', function () {
            if (!$picker.attr('hidden')) {
                closePicker(true);
                return;
            }
            showPicker(false, '');
        });

        $picker.on('keydown', function (event) {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                closePicker(true);
            }
        });
    }

    function attachAll(context) {
        $(context || document).find('.wpd-album-field').each(function () {
            var input = $(this).find('input[type="text"]').get(0);
            if (input) attach(this, input);
        });
    }

    window.WPDAlbumPicker = {
        attach: attach,
        attachAll: attachAll,
        reload: function () {
            cache = null;
            pending = null;
            requestGeneration += 1;
        }
    };

    $(function () { attachAll(document); });
})(jQuery);
