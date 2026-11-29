import { defer, NEVER, of, Subject } from 'rxjs';
import { CanalVentaEnum } from 'src/app/enums/enum';

import { VentaComponent } from './venta.component';

describe('VentaComponent - carga inicial de mesas', () => {
  let component: VentaComponent;
  let espacios: Subject<any>;
  let ambientes: Subject<any>;
  let canales: Subject<any>;
  let productos: Subject<any>;
  let mostrarEspacios: jasmine.Spy;
  let cargarEspacios: jasmine.Spy;
  let cargarAmbientes: jasmine.Spy;
  let cargarCanales: jasmine.Spy;
  let suscribirEspacios: jasmine.Spy;
  let suscribirAmbientes: jasmine.Spy;
  let suscribirCanales: jasmine.Spy;
  let cerrarIndicador: jasmine.Spy;

  function completar<T>(subject: Subject<T>, value: T): void {
    subject.next(value);
    subject.complete();
  }

  function configurar(modoMozo: boolean): void {
    component = Object.create(VentaComponent.prototype) as VentaComponent;
    const c = component as any;
    cerrarIndicador = jasmine.createSpy('cerrarIndicador');
    c.cargaInicialIndicator = { close: cerrarIndicador };
    component.isModoMozo = modoMozo;
    component.canalVentaEnum = CanalVentaEnum;
    component.isLoadingEspacios = true;
    component.cargandoDatosOperacion = true;
    component.mozoSelected = {} as any;
    component.listaPedidosPendientes = [];
    espacios = new Subject<any>();
    ambientes = new Subject<any>();
    canales = new Subject<any>();
    productos = new Subject<any>();
    suscribirEspacios = jasmine.createSpy();
    suscribirAmbientes = jasmine.createSpy();
    suscribirCanales = jasmine.createSpy();
    cargarEspacios = jasmine.createSpy().and.returnValue(defer(() => { suscribirEspacios(); return espacios; }));
    cargarAmbientes = jasmine.createSpy().and.returnValue(defer(() => { suscribirAmbientes(); return ambientes; }));
    cargarCanales = jasmine.createSpy().and.returnValue(defer(() => { suscribirCanales(); return canales; }));
    mostrarEspacios = jasmine.createSpy();
    c.usuarioService = { getUsuarioActual: () => NEVER };
    c.escucharSolicitudesAutorizacion = () => {};
    c.confirmacionImpresionPedidos = { iniciar: () => {} };
    c.configuracionService = { get: () => NEVER };
    c.licenciaTenantService = { obtenerEstado: () => NEVER };
    c.enterFullScreen = () => {};
    c.deviceCapabilities = { requiresLocalPrintBridge: () => false };
    c.spinnerService = { show: jasmine.createSpy(), hide: jasmine.createSpy() };
    c.headerService = { hideHeader: () => {} };
    c.storageService = {
      getCurrentIP: () => 'station',
      getCurrentSession: () => ({ User: { IdEmpleado: 7, NombreUsuario: 'mozo' } }),
    };
    c.TurnoService = { ObtenerTurnoByIP: () => of({ Data: { IdTurno: 1, IdCaja: 2 } }) };
    c.iniciarSolicitudesMesaEnTiempoReal = () => {};
    c.productService = { getProductosParaVenta: () => productos, getAllProductosTablero: () => of({ Data: [] }) };
    c.espaciosService = { GetAllEspaciosConPedidos: cargarEspacios };
    c.ambienteService = { getAllAmbiente: cargarAmbientes };
    c.cajaService = {
      getCanalesVentaByCaja: cargarCanales,
      getCaja: () => of({ Data: {} }),
      getTipoDocumentoByCaja: () => of([]),
    };
    c.pedidoService = { ObtenerPedidosByIdTurno: () => of({ Success: true, Data: [] }) };
    c.empleadoService = { getAllEmpleados: () => of({ Success: true, Data: [] }) };
    c.familiaService = { getFamilias: () => of({ Data: [] }), getSubFamilias: () => of({ Data: [] }) };
    c.observacionService = { getAllObservacion: () => of({ Data: [] }) };
    c.socioNegocioService = { getSocioNegocios: () => of({ Success: true, Data: [] }) };
    c.MostrarEspacios_x_Ambiente = mostrarEspacios;
    c.calcularBotonesDocumento = () => {};
    c.actualizarFlagsCanales = () => {};
  }

  function completarMesas(canal = CanalVentaEnum.ESPACIO): void {
    completar(espacios, { Data: [{ IdEspacio: 1 }] });
    completar(ambientes, { Data: [{ IdAmbiente: 1, Estado: 1 }] });
    completar(canales, [{ IdCanalVenta: canal }]);
  }

  it('muestra las mesas antes del catálogo y habilita la operación al terminar sin duplicar consultas', async () => {
    configurar(true);
    await component.ngOnInit();
    expect(cerrarIndicador).not.toHaveBeenCalled();
    completarMesas();

    expect(component.isLoadingEspacios).toBeFalse();
    expect(component.cargandoDatosOperacion).toBeTrue();
    expect(cerrarIndicador).toHaveBeenCalledTimes(1);
    expect(mostrarEspacios).toHaveBeenCalled();
    expect(component.listaEspaciosTotal.length).toBe(1);
    expect(cargarEspacios).toHaveBeenCalledTimes(1);
    expect(cargarAmbientes).toHaveBeenCalledTimes(1);
    expect(cargarCanales).toHaveBeenCalledTimes(1);
    expect(suscribirEspacios).toHaveBeenCalledTimes(1);
    expect(suscribirAmbientes).toHaveBeenCalledTimes(1);
    expect(suscribirCanales).toHaveBeenCalledTimes(1);

    completar(productos, []);
    expect(component.cargandoDatosOperacion).toBeFalse();
    expect(cerrarIndicador).toHaveBeenCalledTimes(1);
    expect(component.errorCargaInicial).not.toBeTrue();
  });

  it('no muestra mesas anticipadamente si el canal no está configurado', async () => {
    configurar(true);
    await component.ngOnInit();
    completarMesas(CanalVentaEnum.DELIVERY);
    expect(component.isLoadingEspacios).toBeTrue();
    expect(mostrarEspacios).not.toHaveBeenCalled();
    expect(cerrarIndicador).not.toHaveBeenCalled();
    completar(productos, []);
    expect(cerrarIndicador).toHaveBeenCalledTimes(1);
  });

  it('mantiene la carga original de caja hasta completar todos los datos', async () => {
    configurar(false);
    await component.ngOnInit();
    completarMesas();
    expect(component.isLoadingEspacios).toBeTrue();
    completar(productos, []);
    expect(component.isLoadingEspacios).toBeFalse();
    expect(mostrarEspacios).toHaveBeenCalled();
  });

  it('muestra el error y permite reintentar si falla la carga restante', async () => {
    configurar(true);
    await component.ngOnInit();
    completarMesas();
    productos.error(new Error('Sin conexión'));
    expect(component.errorCargaInicial).toBeTrue();
    expect(component.cargandoDatosOperacion).toBeFalse();
  });

  it('cierra el indicador y muestra la pantalla sin turno', async () => {
    configurar(true);
    (component as any).TurnoService.ObtenerTurnoByIP = () => of({ Data: null });

    await component.ngOnInit();

    expect(component.sinTurno).toBeTrue();
    expect(cerrarIndicador).toHaveBeenCalledTimes(1);
  });

  it('cierra el indicador si falla la consulta del turno', async () => {
    configurar(true);
    const turno = new Subject<any>();
    (component as any).TurnoService.ObtenerTurnoByIP = () => turno;
    await component.ngOnInit();
    expect(cerrarIndicador).not.toHaveBeenCalled();

    turno.error(new Error('Sin conexión'));

    expect(component.errorCargaInicial).toBeTrue();
    expect(cerrarIndicador).toHaveBeenCalledTimes(1);
  });

  it('cierra el indicador si se abandona el módulo durante la carga', async () => {
    configurar(true);
    const c = component as any;
    c.solicitudesAutorizacionSubscription = { unsubscribe: () => {} };
    c.headerService.showHeader = () => {};
    await component.ngOnInit();

    component.ngOnDestroy();

    expect(cerrarIndicador).toHaveBeenCalledTimes(1);
  });

  it('carga el turno y las mesas de mozo mientras la comprobación de impresión sigue pendiente', async () => {
    configurar(true);
    const c = component as any;
    let terminarImpresion!: (estado: { disponible: boolean }) => void;
    const impresion = new Promise<{ disponible: boolean }>(resolve => terminarImpresion = resolve);
    const configurarAgente = jasmine.createSpy().and.resolveTo(false);
    const iniciarRespaldo = jasmine.createSpy().and.resolveTo();
    c.deviceCapabilities.requiresLocalPrintBridge = () => true;
    c.estadoImpresion = { comprobar: () => impresion };
    c.agenteImpresionLocal = { configurarSiEstaInstalado: configurarAgente };
    c.agenteImpresionPedidos = { iniciar: iniciarRespaldo };

    await component.ngOnInit();
    completarMesas();
    completar(productos, []);
    expect(component.isLoadingEspacios).toBeFalse();
    expect(component.cargandoDatosOperacion).toBeFalse();
    expect(configurarAgente).not.toHaveBeenCalled();

    terminarImpresion({ disponible: true });
    await impresion;
    await Promise.resolve();
    expect(configurarAgente).toHaveBeenCalledTimes(1);
    expect(iniciarRespaldo).toHaveBeenCalledTimes(1);
  });

  it('no detiene la carga de mozo si falla la inicialización de impresión', async () => {
    configurar(true);
    const c = component as any;
    c.deviceCapabilities.requiresLocalPrintBridge = () => true;
    c.estadoImpresion = { comprobar: () => Promise.reject(new Error('Sin impresión')) };
    spyOn(console, 'warn');

    await component.ngOnInit();
    completarMesas();
    completar(productos, []);
    expect(component.isLoadingEspacios).toBeFalse();
    expect(component.cargandoDatosOperacion).toBeFalse();
    expect(component.errorCargaInicial).not.toBeTrue();
    expect(console.warn).toHaveBeenCalled();
  });

  it('conserva el agente instalado sin iniciar el respaldo web', async () => {
    configurar(true);
    const c = component as any;
    const iniciarRespaldo = jasmine.createSpy().and.resolveTo();
    c.deviceCapabilities.requiresLocalPrintBridge = () => true;
    c.estadoImpresion = { comprobar: () => Promise.resolve({ disponible: true }) };
    c.agenteImpresionLocal = { configurarSiEstaInstalado: () => Promise.resolve(true) };
    c.agenteImpresionPedidos = { iniciar: iniciarRespaldo };

    await c.inicializarImpresion();
    expect(iniciarRespaldo).not.toHaveBeenCalled();
  });

  it('no intenta configurar la impresión local en un dispositivo sin puente local', async () => {
    configurar(true);
    const c = component as any;
    const comprobar = jasmine.createSpy().and.resolveTo({ disponible: true });
    c.estadoImpresion = { comprobar };

    await c.inicializarImpresion();
    expect(comprobar).not.toHaveBeenCalled();
  });

  it('no arranca el agente de respaldo cuando se sale antes de completar la comprobación', async () => {
    configurar(true);
    const c = component as any;
    let terminarImpresion!: (estado: { disponible: boolean }) => void;
    const impresion = new Promise<{ disponible: boolean }>(resolve => terminarImpresion = resolve);
    const configurarAgente = jasmine.createSpy().and.resolveTo(false);
    c.deviceCapabilities.requiresLocalPrintBridge = () => true;
    c.estadoImpresion = { comprobar: () => impresion };
    c.agenteImpresionLocal = { configurarSiEstaInstalado: configurarAgente };
    c.solicitudesAutorizacionSubscription = { unsubscribe: () => {} };
    c.headerService.showHeader = () => {};

    await component.ngOnInit();
    component.ngOnDestroy();
    terminarImpresion({ disponible: true });
    await impresion;
    await Promise.resolve();
    expect(configurarAgente).not.toHaveBeenCalled();
  });

  it('conserva la espera de impresión antes de consultar el turno en caja', async () => {
    configurar(false);
    const c = component as any;
    let terminarImpresion!: (estado: { disponible: boolean }) => void;
    const impresion = new Promise<{ disponible: boolean }>(resolve => terminarImpresion = resolve);
    const consultarTurno = spyOn(c.TurnoService, 'ObtenerTurnoByIP').and.callThrough();
    c.deviceCapabilities.requiresLocalPrintBridge = () => true;
    c.estadoImpresion = { comprobar: () => impresion };

    const inicio = component.ngOnInit();
    expect(consultarTurno).not.toHaveBeenCalled();
    terminarImpresion({ disponible: false });
    await inicio;
    expect(consultarTurno).toHaveBeenCalledTimes(1);
  });
});
