<?php
/**
 * Privacy status decisions for the service-account album picker.
 *
 * @package WP_Piwigo_Display
 */

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
    define( 'ABSPATH', __DIR__ . '/' );
}
if ( ! class_exists( 'WP_Error' ) ) {
    class WP_Error {
        public function __construct( public string $code = 'test' ) {}
    }
}
if ( ! function_exists( 'absint' ) ) {
    function absint( $value ): int {
        return abs( (int) $value );
    }
}

require_once dirname( __DIR__ ) . '/includes/class-wpd-service-account.php';

$assert = static function ( bool $condition, string $message ): void {
    if ( ! $condition ) {
        fwrite( STDERR, $message . PHP_EOL );
        exit( 1 );
    }
};

$classify = new ReflectionMethod( WPD_Service_Account::class, 'classify_album_privacy' );
$service = array(
    array( 'id' => 501, 'name' => 'Public' ),
    array( 'id' => 502, 'name' => 'Privé' ),
    array( 'id' => 503, 'name' => 'Invisible' ),
);
$guest = array( array( 'id' => 501, 'name' => 'Public' ) );
$states = $classify->invoke( null, $service, $guest );
$assert( 'public' === ( $states[501] ?? '' ), 'Anonymous visible ID must be public.' );
$assert( 'private' === ( $states[502] ?? '' ), 'Service-only album must be private.' );
$assert( 'private' === ( $states[503] ?? '' ), 'Service-only album must not default to public.' );
$empty_guest = $classify->invoke( null, $service, array() );
$assert( 'private' === ( $empty_guest[501] ?? '' ), 'Empty guest catalogue must not mark anything public.' );
$unknown = $classify->invoke( null, $service, new WP_Error( 'guest_unavailable' ) );
$assert( 'unknown' === ( $unknown[501] ?? '' ) && 'unknown' === ( $unknown[502] ?? '' ), 'Guest API failure must fail closed for all albums.' );
$assert( array() === $classify->invoke( null, array(), $guest ), 'Empty service catalogue must remain empty.' );
$source = (string) file_get_contents( dirname( __DIR__ ) . '/includes/class-wpd-service-account.php' );
$assert( false !== strpos( $source, '( new WPD_Api( $url ) )->get_all_categories()' ), 'Privacy classification must query anonymous Piwigo API.' );
$assert( false !== strpos( $source, "'privacyStatus'  =>" ), 'Service album payload must expose the privacy status.' );

echo "PRIV-02 / anonymous private album classification: PASS\n";
