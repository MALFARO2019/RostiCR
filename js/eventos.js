/* =====================================================
   Eventos de Rosti — rosti.cr/eventos y rosti.cr/evento/<slug>
   La página la escribe el servidor (services/eventosSitio.js) con el
   contenido del evento ya puesto (para buscadores y vistas previas al
   compartir); este archivo la vuelve a llenar con lo que queda disponible
   y maneja la compra. El cobro es en la página segura de BAC.
   ===================================================== */
(function () {
    'use strict';
    var API = '/api/tienda/eventos';
    // Clave privada de la tienda de pruebas: llega en el #hash del enlace y queda en la sesión (igual que en /pedir).
    var ACCESO = '';
    try {
        var h = (location.hash || '').replace(/^#/, '');
        if (h) { sessionStorage.setItem('rosti.tienda.acceso', h); history.replaceState(null, '', location.pathname + location.search); }
        ACCESO = sessionStorage.getItem('rosti.tienda.acceso') || '';
    } catch (e) { ACCESO = ''; }

    var fmt = function (n) { return '₡' + Math.round(Number(n) || 0).toLocaleString('es-CR'); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    function api(path, opts) {
        opts = opts || {};
        var headers = { 'Content-Type': 'application/json' };
        if (ACCESO) headers['X-Tienda-Acceso'] = ACCESO;
        return fetch(API + path, { method: opts.method || 'GET', headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined })
            .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) { var e = new Error(d.error || 'No se pudo conectar. Probá de nuevo en un momento.'); e.codigo = d.codigo; e.status = r.status; throw e; } return d; }); });
    }

    var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
    var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    // Las fechas llegan como texto 'YYYY-MM-DDTHH:mm' en hora de Costa Rica: se leen por partes, sin pasar por zonas horarias.
    function partes(s) { var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s || ''); return m ? { y: +m[1], m: +m[2], d: +m[3], h: +m[4], mi: +m[5] } : null; }
    function fechaLarga(s) { var p = partes(s); if (!p) return ''; var dia = DIAS[new Date(p.y, p.m - 1, p.d).getDay()]; return dia.charAt(0).toUpperCase() + dia.slice(1) + ' ' + p.d + ' de ' + MESES[p.m - 1] + ' de ' + p.y; }
    function fechaCorta(s) { var p = partes(s); return p ? p.d + ' ' + MESES[p.m - 1].slice(0, 3) + ' ' + p.y : ''; }
    function hora(s) { var p = partes(s); if (!p) return ''; var h12 = p.h % 12 || 12; return h12 + ':' + String(p.mi).padStart(2, '0') + (p.h < 12 ? ' a.m.' : ' p.m.'); }
    function parrafos(t) { return String(t || '').split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) { return '<p>' + esc(p).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>') + '</p>'; }).join(''); }

    var ICO = {
        cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
        pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
        share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
        wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.700 6.700 0 0 1-3.300-2.900c-.2-.4.2-.4.600-1.200.1-.2 0-.3 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.900 2.200 5.200 5.200 0 0 0 1.100 2.700 11.800 11.800 0 0 0 4.500 4c1.700.7 2.300.8 3.100.6a2.700 2.700 0 0 0 1.800-1.200 2.200 2.200 0 0 0 .1-1.200c0-.1-.2-.2-.5-.3Z"/></svg>'
    };

    // ---------------------------------------------------------------------
    // Lista de eventos
    // ---------------------------------------------------------------------
    function pintarLista(raiz) {
        raiz.innerHTML = '<div class="ev-cargando">Cargando eventos…</div>';
        api('').then(function (d) {
            var evs = d.eventos || [];
            if (!evs.length) { raiz.innerHTML = '<div class="ev-vacio">Por ahora no hay eventos programados. ¡Volvé pronto!</div>'; return; }
            raiz.innerHTML = '<div class="ev-lista">' + evs.map(function (e) {
                return '<a class="ev-card" href="/evento/' + esc(e.slug) + '">' +
                    '<div class="ev-card-img">' + (e.imagenUrl ? '<img loading="lazy" src="' + esc(e.imagenUrl) + '" alt="' + esc(e.titulo) + '">' : '') + '</div>' +
                    '<div class="ev-card-txt"><div class="ev-card-fecha">' + esc(fechaCorta(e.inicio)) + ' · ' + esc(hora(e.inicio)) + '</div><h2>' + esc(e.titulo) + '</h2>' +
                    '<div class="ev-card-lugar">' + esc(e.lugar || e.local || '') + '</div>' +
                    (e.desde != null ? '<div class="ev-card-desde">' + (e.desde > 0 ? 'Desde ' + fmt(e.desde) : 'Entrada gratuita') + '</div>' : '') + '</div></a>';
            }).join('') + '</div>';
        }).catch(function () { raiz.innerHTML = '<div class="ev-vacio">Por ahora no hay eventos programados. ¡Volvé pronto!</div>'; });
    }

    // ---------------------------------------------------------------------
    // Un evento
    // ---------------------------------------------------------------------
    var EV = null;                 // el evento como lo manda el servidor
    var cant = {};                 // itemId → cantidad
    var opc = {};                  // itemId → [ por unidad: { grupoId: [opcionId, …] } ]
    var paso = 'elegir';           // elegir | datos
    var datos = { nombre: '', email: '', telefono: '', cedula: '' };
    var aviso = null, enviando = false;
    var clave = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);   // un doble toque en «Pagar» no crea dos compras

    function unidades() { var n = 0; for (var k in cant) n += cant[k]; return n; }
    function precioUnidad(it, u) {
        var p = it.precio, sel = (opc[it.id] || [])[u] || {};
        (it.grupos || []).forEach(function (g) { (sel[g.id] || []).forEach(function (oid) { var o = g.opciones[oid - 1]; if (o) p += o.precio; }); });
        return p;
    }
    function total() { var t = 0; (EV.items || []).forEach(function (it) { for (var u = 0; u < (cant[it.id] || 0); u++) t += precioUnidad(it, u); }); return t; }
    function faltaElegir() {
        var falta = null;
        (EV.items || []).forEach(function (it) {
            for (var u = 0; u < (cant[it.id] || 0); u++) (it.grupos || []).forEach(function (g) {
                var n = (((opc[it.id] || [])[u] || {})[g.id] || []).length;
                if (n < g.min && !falta) falta = 'Elegí ' + (g.min === 1 ? 'una opción' : g.min + ' opciones') + ' de «' + g.nombre + '»' + ((cant[it.id] || 0) > 1 ? ' (' + it.nombre + ' ' + (u + 1) + ')' : '');
            });
        });
        return falta;
    }
    function cambiar(it, delta) {
        var n = Math.max(0, (cant[it.id] || 0) + delta);
        if (delta > 0) {
            if (unidades() >= EV.maxPorCompra) { aviso = { tipo: 'error', texto: 'Se pueden comprar hasta ' + EV.maxPorCompra + ' por compra.' }; pintarCompra(); return; }
            if (it.disponibles != null && n > it.disponibles) return;
        }
        cant[it.id] = n; opc[it.id] = (opc[it.id] || []).slice(0, n); while (opc[it.id].length < n) opc[it.id].push({});
        aviso = null; pintarCompra();
    }
    function elegir(it, u, g, oid, marcado) {
        var sel = opc[it.id][u]; var lista = (sel[g.id] || []).slice();
        if (g.max === 1) lista = marcado ? [oid] : [];
        else if (marcado) { if (lista.length >= g.max) { pintarCompra(); return; } lista.push(oid); }
        else lista = lista.filter(function (x) { return x !== oid; });
        sel[g.id] = lista; aviso = null; pintarCompra();
    }

    var TIT = { entrada: 'Entradas', paquete: 'Paquetes', menu: 'Menú' };
    function htmlItem(it) {
        var n = cant[it.id] || 0, d = it.disponibles;
        // Sin compra en esta página (venta terminada, sin abrir, o por enlace externo) no se muestra el selector de cantidad.
        var sinCompra = !((EV && EV.venta) || {}).abierta;
        var quedan = it.agotado ? '<span class="ev-item-quedan pocas">Agotado</span>' : (d != null && d <= 10 ? '<span class="ev-item-quedan pocas">' + (d === 1 ? 'Queda 1' : 'Quedan ' + d) + '</span>' : '<span class="ev-item-quedan">Cantidad</span>');
        var s = '<div class="ev-item' + (n ? ' con' : '') + '"><div class="ev-item-top"><span class="ev-item-nombre">' + esc(it.nombre) + '</span><span class="ev-item-precio">' + (it.precio > 0 ? fmt(it.precio) : 'Gratis') + '</span></div>' +
            (it.descripcion ? '<div class="ev-item-desc">' + esc(it.descripcion) + '</div>' : '') +
            (sinCompra ? '' : '<div class="ev-item-pie">' + quedan + '<span class="ev-cant"><button type="button" data-menos="' + it.id + '" aria-label="Quitar"' + (n ? '' : ' disabled') + '>−</button><output>' + n + '</output><button type="button" data-mas="' + it.id + '" aria-label="Agregar"' + (it.agotado || (d != null && n >= d) ? ' disabled' : '') + '>+</button></span></div>');
        if (n && (it.grupos || []).length) for (var u = 0; u < n; u++) {
            s += '<div class="ev-opc">' + (n > 1 ? '<div class="ev-opc-n">' + esc(it.nombre) + ' ' + (u + 1) + '</div>' : '');
            it.grupos.forEach(function (g) {
                var sel = ((opc[it.id] || [])[u] || {})[g.id] || [];
                s += '<div class="ev-opc-g">' + esc(g.nombre) + (g.max > 1 ? ' · hasta ' + g.max : '') + (g.min ? '' : ' · opcional') + '</div>';
                g.opciones.forEach(function (o) {
                    s += '<label><input type="' + (g.max === 1 ? 'radio' : 'checkbox') + '" name="o' + it.id + '_' + u + '_' + g.id + '" data-item="' + it.id + '" data-u="' + u + '" data-g="' + g.id + '" data-o="' + o.id + '"' + (sel.indexOf(o.id) >= 0 ? ' checked' : '') + '>' + esc(o.nombre) + (o.precio > 0 ? '<em>+' + fmt(o.precio) + '</em>' : '') + '</label>';
                });
            });
            s += '</div>';
        }
        return s + '</div>';
    }

    function pintarCompra() {
        var caja = document.getElementById('ev-compra'); if (!caja || !EV) return;
        var v = EV.venta || {}, items = EV.items || [], s = '<div class="ev-tarjeta">';
        if (v.modoPrueba) s += '<div class="ev-aviso prueba" style="margin:1rem 1.5rem 0">Modo de prueba: la pasarela no cobra dinero real.</div>';
        if (paso === 'elegir') {
            s += '<div class="ev-compra-tit">Entradas</div>';
            var visto = {};
            ['entrada', 'paquete', 'menu'].forEach(function (tipo) {
                var deTipo = items.filter(function (i) { return i.tipo === tipo; });
                if (!deTipo.length) return;
                if (tipo !== 'entrada' || visto.algo) s += '<div class="ev-grupo-tit">' + TIT[tipo] + '</div>';
                visto.algo = true;
                s += deTipo.map(htmlItem).join('');
            });
            var n = unidades();
            if (v.abierta) s += '<div class="ev-total"><span>Total (' + n + (n === 1 ? ' artículo' : ' artículos') + ')</span><b>' + fmt(total()) + '</b></div>';
            if (aviso) s += '<div class="ev-aviso ' + aviso.tipo + '">' + esc(aviso.texto) + '</div>';
            if (v.externa) s += '<div class="ev-accion"><a class="ev-btn" href="' + esc(v.externa) + '" target="_blank" rel="noopener">Comprar entradas</a></div>';
            else if (!v.abierta) s += '<div class="ev-aviso">' + esc(v.mensaje || 'La compra no está disponible.') + '</div>';
            else s += '<div class="ev-accion"><button type="button" class="ev-btn" id="ev-seguir"' + (n ? '' : ' disabled') + '>Comprar entradas</button></div>';
        } else {
            s += '<div class="ev-compra-tit">Tus datos</div><div class="ev-resumen">';
            items.forEach(function (it) {
                for (var u = 0; u < (cant[it.id] || 0); u++) {
                    var nombres = [];
                    (it.grupos || []).forEach(function (g) { ((opc[it.id][u] || {})[g.id] || []).forEach(function (oid) { nombres.push(g.opciones[oid - 1].nombre); }); });
                    s += '<div><span>' + esc(it.nombre) + (nombres.length ? '<i>' + esc(nombres.join(', ')) + '</i>' : '') + '</span><span>' + fmt(precioUnidad(it, u)) + '</span></div>';
                }
            });
            s += '</div><div class="ev-total"><span>Total</span><b>' + fmt(total()) + '</b></div>' +
                '<form class="ev-form" id="ev-form" novalidate>' +
                '<label>Nombre completo<input name="nombre" autocomplete="name" required maxlength="150" value="' + esc(datos.nombre) + '"></label>' +
                '<label>Correo <small>ahí te llegan las entradas</small><input name="email" type="email" autocomplete="email" inputmode="email" required maxlength="200" value="' + esc(datos.email) + '"></label>' +
                '<label>Teléfono<input name="telefono" type="tel" autocomplete="tel" inputmode="tel" required maxlength="20" value="' + esc(datos.telefono) + '"></label>' +
                '<label>Cédula <small>opcional, sólo si necesitás factura a tu nombre</small><input name="cedula" inputmode="numeric" maxlength="20" value="' + esc(datos.cedula) + '"></label></form>';
            if (aviso) s += '<div class="ev-aviso ' + aviso.tipo + '" style="margin-top:1rem">' + esc(aviso.texto) + '</div>';
            s += '<div class="ev-accion" style="padding-top:1rem"><button type="button" class="ev-btn" id="ev-pagar"' + (enviando ? ' disabled' : '') + '>' + (enviando ? 'Un momento…' : (total() > 0 ? 'Pagar ' + fmt(total()) : 'Confirmar reserva')) + '</button>' +
                '<button type="button" class="ev-btn sec" id="ev-atras"' + (enviando ? ' disabled' : '') + '>Volver</button></div>' +
                (total() > 0 ? '<div class="ev-seguro">El pago se hace en la página segura de BAC Credomatic.</div>' : '');
        }
        if (EV.politica && paso === 'elegir') s += '<div class="ev-seguro">' + esc(EV.politica) + '</div>';
        caja.innerHTML = s + '</div>';
    }

    function leerForm() { var f = document.getElementById('ev-form'); if (!f) return; ['nombre', 'email', 'telefono', 'cedula'].forEach(function (k) { datos[k] = (f.elements[k].value || '').trim(); }); }
    function pagar() {
        leerForm();
        if (!datos.nombre) { aviso = { tipo: 'error', texto: 'Escribí tu nombre.' }; return pintarCompra(); }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email)) { aviso = { tipo: 'error', texto: 'Escribí un correo válido: ahí te llegan las entradas.' }; return pintarCompra(); }
        if (datos.telefono.replace(/\D/g, '').length < 8) { aviso = { tipo: 'error', texto: 'Escribí tu teléfono.' }; return pintarCompra(); }
        var lineas = [];
        (EV.items || []).forEach(function (it) {
            var n = cant[it.id] || 0; if (!n) return;
            if (!(it.grupos || []).length) { lineas.push({ itemId: it.id, cantidad: n }); return; }
            for (var u = 0; u < n; u++) {
                var o = [];
                it.grupos.forEach(function (g) { ((opc[it.id][u] || {})[g.id] || []).forEach(function (oid) { o.push({ grupo: g.id, opcion: oid }); }); });
                lineas.push({ itemId: it.id, cantidad: 1, opciones: o });
            }
        });
        enviando = true; aviso = null; pintarCompra();
        api('/' + encodeURIComponent(EV.slug) + '/comprar', { method: 'POST', body: { cliente: datos, lineas: lineas, claveIdempotencia: clave } }).then(function (r) {
            if (r.pago && r.pago.requerido && r.pago.link) { location.href = r.pago.link; return; }
            enviando = false; cant = {}; opc = {}; paso = 'elegir';
            aviso = { tipo: '', texto: '¡Reserva ' + r.pedido.codigo + ' confirmada! Te enviamos los detalles al correo.' };
            cargar(true);
        }).catch(function (e) {
            enviando = false; aviso = { tipo: 'error', texto: e.message };
            if (e.codigo === 'agotado' || e.codigo === 'item_no_disponible') { paso = 'elegir'; cargar(true); } else pintarCompra();
        });
    }

    function compartir() {
        var url = location.origin + '/evento/' + EV.slug, d = { title: EV.titulo, text: EV.titulo + ' · ' + fechaLarga(EV.inicio), url: url };
        if (navigator.share) { navigator.share(d).catch(function () { }); return; }
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { var b = document.getElementById('ev-compartir'); if (b) { b.lastChild.textContent = ' ¡Enlace copiado!'; setTimeout(function () { b.lastChild.textContent = ' Compartir'; }, 2000); } });
    }

    function pintarEvento(raiz) {
        var e = EV, url = location.origin + '/evento/' + e.slug;
        var horas = hora(e.inicio) + (e.fin ? ' — ' + hora(e.fin) : '');
        var lugar = e.lugar || e.local || '';
        var chipLugar = lugar ? (e.mapaUrl ? '<a class="ev-chip" href="' + esc(e.mapaUrl) + '" target="_blank" rel="noopener">' + ICO.pin + esc(lugar) + '</a>' : '<span class="ev-chip" style="cursor:default">' + ICO.pin + esc(lugar) + '</span>') : '';
        raiz.innerHTML =
            '<section class="ev-hero"><div class="container ev-hero-grid">' +
            '<div class="ev-poster">' + (e.imagenUrl ? '<img src="' + esc(e.imagenUrl) + '" alt="' + esc(e.titulo) + '">' : '') + '</div>' +
            '<div><div class="ev-org"><img src="/images/llamita.png" alt="">' + esc(e.organizador || 'Rosti') + '</div><h1>' + esc(e.titulo) + '</h1>' +
            '<div class="ev-cuando">' + ICO.cal + '<div><strong>' + esc(fechaLarga(e.inicio)) + '</strong><span>' + esc(horas) + '</span></div></div>' +
            '<div class="ev-chips">' + chipLugar +
            '<a class="ev-chip solo" aria-label="Compartir por WhatsApp" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=' + encodeURIComponent(e.titulo + ' · ' + fechaLarga(e.inicio) + ' ' + url) + '">' + ICO.wa + '</a>' +
            '<button type="button" class="ev-chip" id="ev-compartir">' + ICO.share + '<span> Compartir</span></button></div></div></div></section>' +
            '<div class="container ev-cuerpo"><div>' +
            '<div class="ev-tarjeta"><h2>Información del evento</h2><div class="ev-desc">' + parrafos(e.descripcion || e.resumen) + '</div>' +
            ((e.incluye || []).length ? '<h2 style="margin-top:1.2rem">Tu entrada incluye</h2><ul class="ev-incluye">' + e.incluye.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div>' +
            ((e.patrocinadores || []).length ? '<div class="ev-tarjeta"><h2>Patrocinadores</h2><div class="ev-patro">' + e.patrocinadores.map(function (p) {
                var dentro = p.logoUrl ? '<img loading="lazy" src="' + esc(p.logoUrl) + '" alt="' + esc(p.nombre || '') + '">' : esc(p.nombre);
                return p.enlace ? '<a href="' + esc(p.enlace) + '" target="_blank" rel="noopener">' + dentro + '</a>' : '<span>' + dentro + '</span>';
            }).join('') + '</div></div>' : '') +
            (e.politica ? '<div class="ev-tarjeta"><h2>Política de cancelación</h2><p class="ev-politica">' + esc(e.politica) + '</p></div>' : '') +
            '</div><aside class="ev-compra" id="ev-compra"></aside></div>';
        pintarCompra();
    }

    var RAIZ = null, SLUG = null;
    function cargar(soloCompra) {
        return api('/' + encodeURIComponent(SLUG)).then(function (d) {
            EV = d; document.title = d.titulo + ' | Rosti Costa Rica';
            // Lo que ya no está o ya no alcanza se saca de la selección.
            (d.items || []).forEach(function (it) { if (cant[it.id] && it.disponibles != null && cant[it.id] > it.disponibles) { cant[it.id] = it.disponibles; opc[it.id] = (opc[it.id] || []).slice(0, it.disponibles); } });
            if (soloCompra) pintarCompra(); else pintarEvento(RAIZ);
        }).catch(function (e) {
            if (!soloCompra && !RAIZ.querySelector('h1')) RAIZ.innerHTML = '<div class="ev-vacio">' + (e.status === 404 ? 'Este evento no está disponible.' : 'No pudimos cargar el evento. Probá de nuevo en un momento.') + '<br><br><a href="/eventos">Ver todos los eventos</a></div>';
        });
    }

    document.addEventListener('click', function (ev) {
        if (!EV) return;
        var t = ev.target.closest('[data-mas],[data-menos],#ev-seguir,#ev-atras,#ev-pagar,#ev-compartir'); if (!t) return;
        var buscar = function (id) { return (EV.items || []).filter(function (i) { return i.id === Number(id); })[0]; };
        if (t.dataset.mas) cambiar(buscar(t.dataset.mas), 1);
        else if (t.dataset.menos) cambiar(buscar(t.dataset.menos), -1);
        else if (t.id === 'ev-seguir') { var f = faltaElegir(); if (f) { aviso = { tipo: 'error', texto: f }; pintarCompra(); } else { aviso = null; paso = 'datos'; pintarCompra(); var c = document.getElementById('ev-compra'); if (c && window.innerWidth < 960) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
        else if (t.id === 'ev-atras') { leerForm(); aviso = null; paso = 'elegir'; pintarCompra(); }
        else if (t.id === 'ev-pagar') { if (!enviando) pagar(); }
        else if (t.id === 'ev-compartir') compartir();
    });
    document.addEventListener('change', function (ev) {
        var i = ev.target; if (!EV || !i.dataset || !i.dataset.item) return;
        var it = (EV.items || []).filter(function (x) { return x.id === Number(i.dataset.item); })[0]; if (!it) return;
        var g = it.grupos.filter(function (x) { return x.id === Number(i.dataset.g); })[0];
        elegir(it, Number(i.dataset.u), g, Number(i.dataset.o), i.checked);
    });
    document.addEventListener('submit', function (ev) { if (ev.target.id === 'ev-form') { ev.preventDefault(); if (!enviando) pagar(); } });

    function iniciar() {
        var uno = document.getElementById('evento'), lista = document.getElementById('eventos-lista');
        var previa = new URLSearchParams(location.search).get('previa');
        if (uno) { RAIZ = uno; SLUG = uno.getAttribute('data-slug'); cargar(false); }
        else if (lista && previa && /^[a-z0-9-]{3,60}$/.test(previa)) { RAIZ = document.getElementById('eventos-pagina') || lista; SLUG = previa; RAIZ.innerHTML = '<div class="ev-cargando">Cargando…</div>'; cargar(false); }
        else if (lista) pintarLista(lista);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
