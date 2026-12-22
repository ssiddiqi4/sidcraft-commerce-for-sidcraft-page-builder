<?php
/**
 * Event Calendar Unit: a month grid with previous/next navigation and a
 * "subscribe" link (Google Calendar, Apple Calendar, Outlook).
 *
 * Shortcode: [sidccofo_event_calendar category="music"]
 *
 * @package SidcraftCommerce
 */

namespace SidcraftCommerce\Events\Units;

use SidcraftCommerce\Abstracts\Unit;
use SidcraftCommerce\Events\Calendar;

defined( 'ABSPATH' ) || exit;

/**
 * Class Event_Calendar
 */
class Event_Calendar extends Unit {

	/** {@inheritDoc} */
	public function get_name() {
		return 'sidccofo-event-calendar';
	}

	/** {@inheritDoc} */
	public function get_title() {
		return __( 'Event Calendar', 'sidcraft-commerce-for-sidcraft-page-builder' );
	}

	/** {@inheritDoc} */
	public function get_icon() {
		return 'calendar-alt';
	}

	/** {@inheritDoc} */
	public function get_keywords() {
		return array( 'events', 'calendar', 'month', 'schedule' );
	}

	/** {@inheritDoc} */
	public function get_assets() {
		return array(
			'styles'  => array( 'sidccofo-commerce', 'sidccofo-events' ),
			'scripts' => array(),
		);
	}

	/** {@inheritDoc} */
	protected function controls() {
		return array(
			'category'       => array(
				'type'    => 'text',
				'label'   => __( 'Category slugs (comma-separated, optional)', 'sidcraft-commerce-for-sidcraft-page-builder' ),
				'section' => 'content',
				'default' => '',
			),
			'month'          => array(
				'type'    => 'text',
				'label'   => __( 'Start month (YYYY-MM, empty = this month)', 'sidcraft-commerce-for-sidcraft-page-builder' ),
				'section' => 'content',
				'default' => '',
			),
			'range_start'    => array(
				'type'    => 'text',
				'label'   => __( 'Highlight start date (YYYY-MM-DD, optional)', 'sidcraft-commerce-for-sidcraft-page-builder' ),
				'section' => 'content',
				'default' => '',
			),
			'range_end'      => array(
				'type'    => 'text',
				'label'   => __( 'Highlight end date (YYYY-MM-DD, optional; empty = only the start date)', 'sidcraft-commerce-for-sidcraft-page-builder' ),
				'section' => 'content',
				'default' => '',
			),
			'height'         => array(
				'type'    => 'text',
				'label'   => __( 'Height (for example 600px; empty = automatic). You can also drag the bottom edge on the canvas.', 'sidcraft-commerce-for-sidcraft-page-builder' ),
				'section' => 'content',
				'default' => '',
			),
			'show_subscribe' => array(
				'type'    => 'switch',
				'label'   => __( 'Show “Subscribe” links', 'sidcraft-commerce-for-sidcraft-page-builder' ),
				'section' => 'content',
				'default' => true,
			),
			'show_list'      => array(
				'type'    => 'switch',
				'label'   => __( 'List the month’s events under the grid', 'sidcraft-commerce-for-sidcraft-page-builder' ),
				'section' => 'content',
				'default' => true,
			),
		);
	}

	/**
	 * {@inheritDoc}
	 *
	 * @param array $settings Settings.
	 */
	protected function render_html( array $settings ) {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Navigation only.
		$month = isset( $_GET['scev_month'] ) ? sanitize_text_field( wp_unslash( $_GET['scev_month'] ) ) : (string) $settings['month'];
		$range_start = preg_match( '/^\d{4}-\d{2}-\d{2}$/', trim( (string) $settings['range_start'] ) ) ? trim( (string) $settings['range_start'] ) : '';
		$range_end   = preg_match( '/^\d{4}-\d{2}-\d{2}$/', trim( (string) $settings['range_end'] ) ) ? trim( (string) $settings['range_end'] ) : '';
		if ( '' === $range_end ) {
			$range_end = $range_start;
		}
		if ( '' !== $range_start && $range_end < $range_start ) {
			list( $range_start, $range_end ) = array( $range_end, $range_start );
		}
		if ( '' === trim( $month ) && '' !== $range_start && ! isset( $_GET['scev_month'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Navigation only.
			$month = substr( $range_start, 0, 7 );
		}
		$month = preg_match( '/^(\d{4}-(?:0[1-9]|1[0-2]))(?:-\d{2})?$/', trim( $month ), $m ) ? $m[1] : wp_date( 'Y-m' );
		$height = '';
		$h      = $settings['height'];
		$vars   = array();
		foreach ( array(
			'desktop' => '--sc-cal-h',
			'tablet'  => '--sc-cal-ht',
			'mobile'  => '--sc-cal-hm',
		) as $device => $var ) {
			$value = is_array( $h ) ? ( $h[ $device ] ?? '' ) : ( 'desktop' === $device ? $h : '' );
			$value = is_string( $value ) ? trim( $value ) : '';
			if ( preg_match( '/^\d+(?:\.\d+)?(?:px|vh|em|rem)?$/', $value ) ) {
				$vars[] = $var . ':' . ( ctype_digit( $value ) || is_numeric( $value ) ? $value . 'px' : $value );
			}
		}
		if ( $vars ) {
			$height = implode( ';', $vars );
		}
		return $this->template(
			'events/calendar.php',
			array(
				'data'     => Calendar::month( $month, (string) $settings['category'] ),
				'settings' => $settings,
				'height'   => $height,
				'range'    => array( $range_start, $range_end ),
			)
		);
	}
}
