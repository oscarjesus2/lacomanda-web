import { DialogVentasgeneralesComponent } from './dialog-ventasgenerales.component';
import { VentasInterface } from 'src/app/interfaces/ventas.interface';
import { MatSort } from '@angular/material/sort';
import { of } from 'rxjs';

describe('DialogVentasgeneralesComponent', () => {
  let component: DialogVentasgeneralesComponent;
  let ventaService: jasmine.SpyObj<any>;
  let spinner: jasmine.SpyObj<any>;
  let reprintFormat: jasmine.SpyObj<any>;
  let excel: jasmine.SpyObj<any>;

  beforeEach(() => {
    ventaService = jasmine.createSpyObj('VentaService', [
      'getListadoVentas',
      'descargarArchivoComprobante',
      'enviarComprobantePorCorreo',
      'getImpresionComprobanteVenta',
      'anularDocumentoVenta',
    ]);
    spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    reprintFormat = jasmine.createSpyObj('ReprintFormatService', ['choose']);
    excel = jasmine.createSpyObj('VentasGeneralesExcelService', ['descargar']);
    component = new DialogVentasgeneralesComponent(
      jasmine.createSpyObj('MatDialogRef', ['close']),
      ventaService,
      spinner,
      jasmine.createSpyObj('MatDialog', ['open']),
      jasmine.createSpyObj('TenantTextCatalogService', ['get']),
      jasmine.createSpyObj('LicenciaTenantService', [
        'obtenerEstado',
        'evaluar',
        'obtenerCuotaComprobantes',
      ]),
      { snapshot: { PaisISO2: 'PE' } } as any,
      reprintFormat,
      { getCurrentUser: () => ({ IdNivel: 1 }) } as any,
      excel,
    );
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('inicia el rango en la fecha local actual', () => {
    const hoy = new Date();
    const esperado = [
      hoy.getFullYear(),
      String(hoy.getMonth() + 1).padStart(2, '0'),
      String(hoy.getDate()).padStart(2, '0'),
    ].join('-');

    expect(component.fechaDesde).toBe(esperado);
    expect(component.fechaHasta).toBe(esperado);
  });

  it('solo permite anular un documento vigente', () => {
    expect(component.esDocumentoActivo(venta({ Estado: 1 }))).toBeTrue();
    expect(component.esDocumentoActivo(venta({ Estado: 2 }))).toBeFalse();
    expect(component.esDocumentoActivo(null)).toBeFalse();
  });

  it('valida el correo del cliente antes de habilitar el envío', () => {
    expect(component.tieneCorreoValido(
      venta({ ClienteCorreo: 'cliente@ejemplo.com' }))).toBeTrue();
    expect(component.tieneCorreoValido(
      venta({ ClienteCorreo: 'sin-arroba' }))).toBeFalse();
    expect(component.tieneCorreoValido(
      venta({ ClienteCorreo: null }))).toBeFalse();
  });

  it('filtra por texto, tipo de documento, caja y estado de pago', () => {
    component.ventas = [
      venta({
        IdVenta: 1,
        Documento: 'F001-101',
        Cliente: 'Restaurante Uno',
        TipoDocumento: 'Factura',
        Caja: 'Caja principal',
        IdEstadoPago: 2,
      }),
      venta({
        IdVenta: 2,
        Documento: 'B001-202',
        Cliente: 'Cliente Varios',
        TipoDocumento: 'Boleta',
        Caja: 'Caja terraza',
        IdEstadoPago: 1,
      }),
    ];
    component.textoFiltro = 'restaurante';
    component.tipoDocumentoSeleccionado = 'Factura';
    component.cajaSeleccionada = 'Caja principal';
    component.estadoPagoSeleccionado = 2;

    component.aplicarFiltro();

    expect(component.dataSource.filteredData.map(item => item.IdVenta)).toEqual([1]);
  });

  it('filtra todas las ventas con Material y actualiza los contadores', () => {
    component.ventas = [
      venta({ IdVenta: 1, Cliente: 'José', Estado: 1, EstadoFiscal: 2 }),
      venta({ IdVenta: 2, Cliente: 'Ana', Estado: 2, EstadoFiscal: 3 }),
    ];
    component.aplicarFiltro();
    component.aplicarBusqueda('  jose  ');

    expect(component.dataSource.filteredData.map(item => item.IdVenta)).toEqual([1]);
    expect(component.totalGenerados).toBe(1);
    expect(component.totalNoVigentes).toBe(0);
    expect(component.totalAtencionFiscal).toBe(1);
    component.limpiarBusqueda();
    expect(component.dataSource.filteredData.length).toBe(2);
  });

  it('exporta todos los resultados filtrados en el orden de la tabla y conserva la consulta aplicada', () => {
    const registros = Array.from({ length: 16 }, (_, indice) => venta({
      IdVenta: indice + 1,
      Cliente: indice === 15 ? 'Otro' : 'Restaurante',
      Total: indice + 1,
    }));
    ventaService.getListadoVentas.and.returnValue(of(registros));
    component.fechaDesde = '2026-12-01';
    component.fechaHasta = '2026-12-05';
    component.incluirVentasExpress = true;
    component.loadVentas();
    component.fechaDesde = '2026-12-03'; // Todavía no se ha pulsado Consultar.
    component.incluirVentasExpress = false;
    component.textoFiltro = 'restaurante';
    component.aplicarBusqueda(component.textoFiltro);
    spyOnProperty(component.dataSource, 'sort', 'get').and.returnValue({
      active: 'Total', direction: 'desc',
    } as MatSort);

    component.exportarExcel();

    expect(excel.descargar).toHaveBeenCalled();
    const [exportadas, filtros] = excel.descargar.calls.mostRecent().args;
    expect(exportadas.length).toBe(15);
    expect(exportadas[0].Total).toBe(15);
    expect(exportadas[14].Total).toBe(1);
    expect(filtros.fechaDesde).toBe('2026-12-01');
    expect(filtros.fechaHasta).toBe('2026-12-05');
    expect(filtros.incluirExpress).toBeTrue();
    expect(filtros.busqueda).toBe('restaurante');
  });

  it('no exporta mientras se consulta o no hay resultados visibles', () => {
    ventaService.getListadoVentas.and.returnValue(of([venta()]));
    component.loadVentas();
    component.procesando = true;
    component.exportarExcel();
    component.procesando = false;
    component.aplicarBusqueda('no existe');
    component.exportarExcel();
    expect(excel.descargar).not.toHaveBeenCalled();
  });

  it('permite buscar por datos visibles, incluido importe y fecha de venta', () => {
    component.ventas = [venta({ IdVenta: 1, FechaVenta: '2026-12-05', Total: 900 })];
    component.aplicarFiltro();
    component.aplicarBusqueda('05/12/2026');
    expect(component.dataSource.filteredData.length).toBe(1);
    component.aplicarBusqueda('900');
    expect(component.dataSource.filteredData.length).toBe(1);
  });

  it('ordena importes como numeros y la fecha de registro cronologicamente', () => {
    const ventas = [
      venta({ IdVenta: 1, Total: 100, FechaRegistroUtc: '2026-12-05T13:00:00Z' }),
      venta({ IdVenta: 2, Total: 20, FechaRegistroUtc: '2026-12-05T12:00:00Z' }),
    ];
    const ordenar = (columna: string) => component.dataSource.sortData(
      [...ventas], { active: columna, direction: 'asc' } as MatSort,
    ).map(item => item.IdVenta);

    expect(ordenar('Total')).toEqual([2, 1]);
    expect(ordenar('FechaRegistroUtc')).toEqual([2, 1]);
  });

  it('reconoce estados fiscales que requieren atención', () => {
    component.dataSource.data = [
      venta({ IdVenta: 1, EstadoFiscal: 2 }),
      venta({ IdVenta: 2, EstadoFiscal: 7 }),
      venta({ IdVenta: 3, EstadoFiscal: 3 }),
    ];

    expect(component.totalAtencionFiscal).toBe(2);
    expect(component.claseEstadoFiscal(component.dataSource.data[0]))
      .toBe('danger');
    expect(component.claseEstadoFiscal(component.dataSource.data[2]))
      .toBe('success');
  });

  it('no descarga el PDF cuando se cancela la selección de formato', async () => {
    component.ventaSeleccionada = venta();
    reprintFormat.choose.and.resolveTo(null);

    await component.descargarArchivo('pdf');

    expect(ventaService.getImpresionComprobanteVenta).not.toHaveBeenCalled();
    expect(spinner.show).not.toHaveBeenCalled();
  });

  it('descarga la representación A4 seleccionada', async () => {
    component.ventaSeleccionada = venta({ IdVenta: 19, Documento: 'F001-19' });
    reprintFormat.choose.and.resolveTo(2);
    ventaService.getImpresionComprobanteVenta.and.returnValue(of({
      Success: true,
      Message: 'ok',
      Data: [{ Documento: 'JVBERg==' }],
    }));
    const enlace = jasmine.createSpyObj('HTMLAnchorElement', ['click']);
    spyOn(document, 'createElement').and.returnValue(enlace as HTMLAnchorElement);
    spyOn(URL, 'createObjectURL').and.returnValue('blob:pdf');
    spyOn(URL, 'revokeObjectURL');

    await component.descargarArchivo('pdf');

    expect(ventaService.getImpresionComprobanteVenta).toHaveBeenCalledWith(19, 2);
    expect(enlace.download).toBe('F001-19-A4.pdf');
    expect(enlace.click).toHaveBeenCalled();
    expect(spinner.hide).toHaveBeenCalled();
  });

  it('mantiene la descarga XML sin solicitar formato de impresión', async () => {
    component.ventaSeleccionada = venta({ IdVenta: 20, Documento: 'F001-20' });
    ventaService.descargarArchivoComprobante.and.returnValue(
      of(new Blob(['xml'], { type: 'application/xml' })),
    );
    const enlace = jasmine.createSpyObj('HTMLAnchorElement', ['click']);
    spyOn(document, 'createElement').and.returnValue(enlace as HTMLAnchorElement);
    spyOn(URL, 'createObjectURL').and.returnValue('blob:xml');
    spyOn(URL, 'revokeObjectURL');

    await component.descargarArchivo('xml');

    expect(reprintFormat.choose).not.toHaveBeenCalled();
    expect(ventaService.descargarArchivoComprobante).toHaveBeenCalledWith(20, 'xml');
    expect(enlace.download).toBe('F001-20.xml');
  });

  function venta(
    cambios: Partial<VentasInterface> = {},
  ): VentasInterface {
    return {
      IdVenta: 1,
      IdCaja: 1,
      Caja: 'Caja principal',
      TipoDocumento: 'Factura',
      Documento: 'F001-1',
      Cliente: 'Cliente',
      NumeroIdentificacion: '12345678',
      ClienteCorreo: 'cliente@ejemplo.com',
      FechaVenta: '2026-09-21',
      Moneda: 'PEN',
      Dscto: 0,
      Total: 100,
      IdTurno: 1,
      EstadoDescripcion: 'Generado',
      Estado: 1,
      EstadoFiscal: 3,
      EstadoFiscalDescripcion: 'Aceptado',
      NombreArchivo: 'F001-1',
      IdEstadoPago: 1,
      EstadoPago: 'Pagado',
      IdCanalVenta: 1,
      ...cambios,
    };
  }
});
