/**
 * Sidcraft Commerce — editor canvas previews inside Sidcraft Page Builder.
 *
 * Sidcraft draws each Unit on its canvas through the JS filter
 * `editor/node/body_html/<type>`. Commerce Units render on the server, so
 * this asks POST /sidcraft-commerce/v1/editor/preview for the HTML, caches it
 * per settings, and repaints the canvas when it arrives. The canvas iframe
 * also gets the store's front-end CSS (as <link> stylesheets) so previews
 * match the live page.
 */
( function () {
	'use strict';

	var LB = window.SidcraftPageBuilder;
	var cfg = window.sidccofoEditor || {};
	if ( ! LB || ! LB.hooks || ! Array.isArray( cfg.types ) ) {
		return;
	}

	var cache = {};
	var pending = {};
	var timers = {};
	var last = {}; // node id => last HTML shown, so a changed setting never flashes "Loading".
	var month = {}; // calendar node id => { base, value }: the month the editor's arrows moved to.
	var NAV = 'sidccofo-event-calendar';

	function hash( str ) {
		var h = 2166136261;
		for ( var i = 0; i < str.length; i++ ) {
			h ^= str.charCodeAt( i );
			h = Math.imul( h, 16777619 );
		}
		return ( h >>> 0 ).toString( 36 );
	}

	function settingsOf( node ) {
		var s = node.settings || {};
		var m = month[ node.id ];
		if ( node.type === NAV && m && m.base === JSON.stringify( s ) ) {
			s = Object.assign( {}, s, { month: m.value } );
		}
		return s;
	}

	function keyFor( node ) {
		return node.type + ':' + JSON.stringify( settingsOf( node ) );
	}

	function frameDoc() {
		var frame = document.getElementById( 'lb-editor-frame' );
		return frame && frame.contentDocument;
	}

	/** Paint arrived HTML straight into the canvas: no full re-render, so typing in a setting keeps its focus. */
	function paint( key, html ) {
		var doc = frameDoc();
		if ( ! doc ) {
			return;
		}
		doc.querySelectorAll( '[data-sc-key="' + hash( key ) + '"]' ).forEach( function ( el ) {
			el.classList.remove( 'sc-editor-preview--loading' );
			el.innerHTML = html;
			var id = el.getAttribute( 'data-sc-node' );
			if ( id ) {
				last[ id ] = html;
			}
		} );
	}

	function fetchPreview( node, key ) {
		pending[ key ] = true;
		var data = LB.data || {};
		fetch( cfg.preview, {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': data.nonce || '' },
			body: JSON.stringify( { type: node.type, settings: settingsOf( node ), post_id: data.postId || 0 } ),
		} )
			.then( function ( r ) {
				return r.ok ? r.json() : null;
			} )
			.then( function ( res ) {
				delete pending[ key ];
				cache[ key ] = ( res && res.html ) || '';
				paint( key, cache[ key ] );
			} )
			.catch( function () {
				delete pending[ key ];
			} );
	}

	/** Ask for a preview once typing pauses. */
	function schedule( node, key, now ) {
		if ( pending[ key ] ) {
			return;
		}
		clearTimeout( timers[ node.id ] );
		var snapshot = JSON.parse( JSON.stringify( node ) );
		timers[ node.id ] = setTimeout( function () {
			if ( ! Object.prototype.hasOwnProperty.call( cache, key ) && ! pending[ key ] ) {
				fetchPreview( snapshot, key );
			}
		}, now ? 0 : 450 );
	}

	function box( node, key, inner, loading ) {
		var inert = node.type === NAV ? '' : ' inert';
		return '<div class="sc-editor-preview' + ( loading ? ' sc-editor-preview--loading' : '' ) + '" data-sc-node="' + String( node.id || '' ).replace( /[^\w-]/g, '' ) + '" data-sc-key="' + hash( key ) + '"' + inert + '>' + inner + '</div>';
	}

	cfg.types.forEach( function ( type ) {
		LB.hooks.addFilter(
			'editor/node/body_html/' + type,
			function ( html, node, helpers ) {
				var key = keyFor( node );
				if ( Object.prototype.hasOwnProperty.call( cache, key ) ) {
					last[ node.id ] = cache[ key ];
					return box( node, key, cache[ key ], false );
				}
				schedule( node, key, false );
				if ( last[ node.id ] ) {
					return box( node, key, last[ node.id ], false );
				}
				var esc = ( helpers && helpers.esc ) || String;
				return box( node, key, esc( cfg.loading || 'Loading…' ), true );
			},
			10,
			'sidcraft-commerce'
		);
	} );

	/** The calendar's arrows move the preview month; every other link in a preview does nothing. */
	function bindClicks( doc ) {
		doc.addEventListener( 'click', function ( e ) {
			var a = e.target && e.target.closest ? e.target.closest( '.sc-editor-preview a' ) : null;
			if ( ! a ) {
				return;
			}
			e.preventDefault();
			var head = a.closest( '.sc-ev-cal__head' );
			var wrap = a.closest( '[data-sc-node]' );
			if ( ! head || ! wrap ) {
				return;
			}
			var m = /[?&]scev_month=(\d{4}-\d{2})/.exec( a.getAttribute( 'href' ) || '' );
			var node = LB.getNode && LB.getNode( wrap.getAttribute( 'data-sc-node' ) );
			if ( ! m || ! node ) {
				return;
			}
			month[ node.id ] = { base: JSON.stringify( node.settings || {} ), value: m[ 1 ] };
			var key = keyFor( node );
			wrap.setAttribute( 'data-sc-key', hash( key ) );
			if ( Object.prototype.hasOwnProperty.call( cache, key ) ) {
				paint( key, cache[ key ] );
			} else {
				schedule( node, key, true );
			}
		}, true );
	}

	/** Put the store CSS into the canvas iframe (once per frame document). */
	function injectStyles() {
		var frame = document.getElementById( 'lb-editor-frame' );
		var doc = frame && frame.contentDocument;
		if ( ! doc || ! doc.head || doc.getElementById( 'sc-editor-styles' ) ) {
			return;
		}
		bindClicks( doc );
		var marker = doc.createElement( 'meta' );
		marker.id = 'sc-editor-styles';
		doc.head.appendChild( marker );
		( cfg.styles || [] ).forEach( function ( href ) {
			var link = doc.createElement( 'link' );
			link.rel = 'stylesheet';
			link.href = href;
			doc.head.appendChild( link );
		} );
	}

	LB.hooks.addAction( 'editor/render', injectStyles, 10, 'sidcraft-commerce' );
	LB.hooks.addAction( 'editor/init', injectStyles, 10, 'sidcraft-commerce' );
} )();
