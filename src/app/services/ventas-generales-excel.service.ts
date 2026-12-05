import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { VentasInterface } from '../interfaces/ventas.interface';
import { TenantTextCatalogService } from './localization/tenant-text-catalog.service';

export interface FiltrosVentasGeneralesExcel {
  fechaDesde: string;
  fechaHasta: string;
  estadoConsultado: string;
  pagoConsultado: string;
  pagoFiltrado: string;
  incluirExpress: boolean;
  tipoDocumento: string;
  caja: string;
  busqueda: string;
}

@Injectable({ providedIn: 'root' })
export class VentasGeneralesExcelService {
  constructor(private readonly textos: TenantTextCatalogService) {}

  descargar(ventas: VentasInterface[], filtros: FiltrosVentasGeneralesExcel): void {
    const libro = this.crearLibro(ventas, filtros);
    XLSX.writeFile(libro, `ventas-generales-${filtros.fechaDesde}-${filtros.fechaHasta}.xlsx`);
  }

  crearLibro(ventas: VentasInterface[], filtros: FiltrosVentasGeneralesExcel): XLSX.WorkBook {
    const t = (key: Parameters<TenantTextCatalogService['get']>[0]) => this.textos.get(key);
    const resumen: (string | number)[][] = [
      [t('generalSales')],
      [t('dateFrom'), filtros.fechaDesde, t('dateTo'), filtros.fechaHasta],
      [t('salesExcelConsultedState'), filtros.estadoConsultado],
      [t('salesExcelConsultedPaymentState'), filtros.pagoConsultado],
      [t('salesExcelCurrentPaymentState'), filtros.pagoFiltrado],
      [t('includeExpressSales'), t(filtros.incluirExpress ? 'yes' : 'no')],
      [t('documentType'), filtros.tipoDocumento],
      [t('register'), filtros.caja],
      [t('search'), filtros.busqueda],
      [],
      [t('totalDocuments'), ventas.length],
      [t('generatedDocuments'), ventas.filter(venta => venta.Estado === 1).length],
      [t('inactiveDocuments'), ventas.filter(venta => venta.Estado !== 1).length],
      [t('fiscalAttention'), ventas.filter(venta => venta.EstadoFiscal === 2 || venta.EstadoFiscal === 7).length],
      [],
      [t('salesExcelAmountByCurrency')],
      [t('currency'), t('totalDocuments'), t('total')],
    ];
    const monedas = new Map<string, { cantidad: number; total: number }>();
    for (const venta of ventas) {
      const moneda = venta.Moneda ?? '';
      const acumulado = monedas.get(moneda) ?? { cantidad: 0, total: 0 };
      acumulado.cantidad++;
      acumulado.total += venta.Total;
      monedas.set(moneda, acumulado);
    }
    for (const [moneda, acumulado] of monedas) {
      resumen.push([moneda, acumulado.cantidad, acumulado.total]);
    }

    const filas: (string | number)[][] = [[
      t('documentNumber'), t('date'), t('register'), t('customer'),
      t('identityNumber'), t('documentType'), t('total'), t('currency'),
      t('salesRegistrationDate'), t('paymentState'), t('state'), t('fiscalState'),
    ]];
    for (const venta of ventas) {
      filas.push([
        venta.Documento ?? '', this.fechaVentaExcel(venta.FechaVenta), venta.Caja ?? '',
        venta.Cliente ?? '', venta.NumeroIdentificacion ?? '', venta.TipoDocumento ?? '',
        venta.Total, venta.Moneda ?? '', this.fechaRegistroExcel(venta.FechaRegistroUtc),
        venta.EstadoPago ?? '', venta.EstadoDescripcion ?? '', venta.EstadoFiscalDescripcion ?? '',
      ]);
    }

    const libro = XLSX.utils.book_new();
    const hojaResumen = XLSX.utils.aoa_to_sheet(resumen);
    hojaResumen['!cols'] = [{ wch: 42 }, { wch: 25 }, { wch: 22 }, { wch: 18 }];
    for (let fila = 18; fila <= resumen.length; fila++) {
      if (hojaResumen[`C${fila}`]?.t === 'n') hojaResumen[`C${fila}`].z = '#,##0.00';
    }
    XLSX.utils.book_append_sheet(libro, hojaResumen, t('salesExcelSummary'));
    const hojaVentas = XLSX.utils.aoa_to_sheet(filas);
    hojaVentas['!cols'] = [18, 14, 22, 38, 22, 21, 17, 18, 22, 18, 18, 22].map(wch => ({ wch }));
    hojaVentas['!autofilter'] = { ref: `A1:L${filas.length}` };
    for (let fila = 2; fila <= filas.length; fila++) {
      if (hojaVentas[`B${fila}`]?.t === 'n') hojaVentas[`B${fila}`].z = 'dd/mm/yyyy';
      if (hojaVentas[`G${fila}`]?.t === 'n') hojaVentas[`G${fila}`].z = '#,##0.00';
      if (hojaVentas[`I${fila}`]?.t === 'n') hojaVentas[`I${fila}`].z = 'dd/mm/yyyy hh:mm';
    }
    XLSX.utils.book_append_sheet(libro, hojaVentas, t('salesExcelDetails'));
    return libro;
  }

  private fechaVentaExcel(value: string): number | string {
    const fecha = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
    return fecha ? this.numeroFecha(+fecha[1], +fecha[2] - 1, +fecha[3]) : '';
  }

  private fechaRegistroExcel(value: string | null | undefined): number | string {
    if (!value) return '';
    const fecha = new Date(value);
    if (Number.isNaN(fecha.getTime())) return '';
    return this.numeroFecha(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), fecha.getHours(), fecha.getMinutes(), fecha.getSeconds());
  }

  private numeroFecha(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number {
    return (Date.UTC(year, month, day, hour, minute, second) - Date.UTC(1899, 11, 30)) / 86400000;
  }
}
