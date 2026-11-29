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

  function completar<T>(subject: Subject<T>, value: T): void {
    subject.next(value);
    subject.complete();
  }

  function configurar(modoMozo: boolean): void {
    component = Object.create(VentaComponent.prototype) as VentaComponent;
    const c = component as any;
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
    completarMesas();

    expect(component.isLoadingEspacios).toBeFalse();
    expect(component.cargandoDatosOperacion).toBeTrue();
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
    expect(component.errorCargaInicial).not.toBeTrue();
  });

  it('no muestra mesas anticipadamente si el canal no está configurado', async () => {
    configurar(true);
    await component.ngOnInit();
    completarMesas(CanalVentaEnum.DELIVERY);
    expect(component.isLoadingEspacios).toBeTrue();
    expect(mostrarEspacios).not.toHaveBeenCalled();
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
});
