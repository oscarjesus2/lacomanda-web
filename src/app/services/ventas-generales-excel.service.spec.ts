import * as XLSX from 'xlsx';
import { VentasInterface } from '../interfaces/ventas.interface';
import { TenantTextCatalogService } from './localization/tenant-text-catalog.service';
import { FiltrosVentasGeneralesExcel, VentasGeneralesExcelService } from './ventas-generales-excel.service';

describe('VentasGeneralesExcelService', () => {
  const textos = { get: (clave: string) => clave } as TenantTextCatalogService;
  const servicio = new VentasGeneralesExcelService(textos);
  const filtros: FiltrosVentasGeneralesExcel = {
    fechaDesde: '2026-12-01', fechaHasta: '2026-12-05', estadoConsultado: 'Todos',
    pagoConsultado: 'Todos', pagoFiltrado: 'Todos', incluirExpress: true,
    tipoDocumento: 'Todos', caja: 'Todas', busqueda: '',
  };

  it('conserva los datos visibles, identificaciones con ceros y totales por moneda', () => {
    const venta = {
      Documento: 'B001-000001', FechaVenta: '2026-12-05', Caja: 'Principal',
      Cliente: 'Cliente Varios', NumeroIdentificacion: '00000001', TipoDocumento: 'Boleta',
      Total: 900, Moneda: 'PEN', FechaRegistroUtc: '2026-12-05T15:37:00Z',
      EstadoPago: 'Pagado', EstadoDescripcion: 'Generado', Estado: 1,
      EstadoFiscalDescripcion: 'Aceptado', EstadoFiscal: 3,
    } as VentasInterface;
    const libro = servicio.crearLibro([venta, { ...venta, Total: 50, Moneda: 'USD' }], filtros);
    const detalle = libro.Sheets.salesExcelDetails;
    const resumen = XLSX.utils.sheet_to_json<(string | number)[]>(libro.Sheets.salesExcelSummary, { header: 1 });

    expect(libro.SheetNames).toEqual(['salesExcelSummary', 'salesExcelDetails']);
    expect(detalle.A2.v).toBe('B001-000001');
    expect(detalle.E2.v).toBe('00000001');
    expect(detalle.E2.t).toBe('s');
    expect(detalle.G2.v).toBe(900);
    expect(detalle.B2.z).toBe('dd/mm/yyyy');
    expect(detalle.I2.z).toBe('dd/mm/yyyy hh:mm');
    expect(detalle['!autofilter']?.ref).toBe('A1:L3');
    expect(resumen).toContain(['PEN', 1, 900] as any);
    expect(resumen).toContain(['USD', 1, 50] as any);
  });
});
