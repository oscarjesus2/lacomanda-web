import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { ComparativoVentasDashboard, EvolucionMargenDashboard } from '../models/dashboard-ejecutivo.models';
import { DashboardEnfoqueFecha } from '../models/dashboard-filtro.models';
import { DetalleVentaDashboard } from './dashboard-reportes.service';
import { TenantTextCatalogService } from './localization/tenant-text-catalog.service';
import { AnulacionDashboard } from '../models/anulacion-dashboard.models';

@Injectable({ providedIn: 'root' })
export class ExportarDashboardExcelService {
  constructor(private readonly textos: TenantTextCatalogService) {}

  anulaciones(filas: AnulacionDashboard[], fechaInicial: string, fechaFinal: string, enfoque: DashboardEnfoqueFecha, seleccion: string | null): void {
    const t = (es: string, en: string) => this.etiqueta(es, en);
    const libro = XLSX.utils.book_new();
    const productos = new Map<string, number>();
    for (const fila of filas) productos.set(fila.Producto, (productos.get(fila.Producto) ?? 0) + fila.Cantidad);
    const resumen: (string | number)[][] = [
      [this.textos.get('voids')],
      [t('Desde', 'From'), fechaInicial, t('Hasta', 'To'), fechaFinal],
      [t('Enfoque', 'Basis'), enfoque === 'Turno' ? t('Turno', 'Shift') : t('Fecha de venta', 'Sale date')],
      [t('Producto seleccionado', 'Selected product'), seleccion ?? t('Todos', 'All')],
      [t('Unidades anuladas', 'Voided units'), filas.reduce((sum, fila) => sum + fila.Cantidad, 0)],
      [t('Importe afectado', 'Affected amount'), filas.reduce((sum, fila) => sum + fila.Importe, 0)],
      [t('Registros', 'Entries'), filas.length], [],
      [t('Producto', 'Product'), t('Cantidad', 'Quantity')],
      ...[...productos.entries()].sort((a, b) => b[1] - a[1]).map(([producto, cantidad]) => [producto, cantidad])
    ];
    this.agregar(libro, t('Resumen', 'Summary'), resumen);
    const filasDetalle: (string | number)[][] = [[t('Fecha de operación', 'Operation date'), t('Fecha de anulación', 'Void date'), t('Origen', 'Source'), t('Documento', 'Document'), t('Producto', 'Product'), t('Cantidad', 'Quantity'), t('Precio unitario', 'Unit price'), t('Importe', 'Amount'), t('Motivo', 'Reason'), t('Autorizado por', 'Authorized by')]];
    for (const f of filas) filasDetalle.push([f.FechaOperacion, f.FechaAnulacion ?? '', f.Origen, f.Documento, f.Producto, f.Cantidad, f.PrecioUnitario, f.Importe, f.Motivo ?? '', f.Autoriza ?? '']);
    const hoja = this.agregar(libro, t('Detalle', 'Details'), filasDetalle);
    hoja['!autofilter'] = { ref: `A1:J${filasDetalle.length}` };
    if (seleccion) {
      const filtradas = filasDetalle.filter((fila, i) => i === 0 || fila[4] === seleccion);
      const hojaFiltrada = this.agregar(libro, t('Producto seleccionado', 'Selected product'), filtradas);
      hojaFiltrada['!autofilter'] = { ref: `A1:J${filtradas.length}` };
    }
    XLSX.writeFile(libro, `anulaciones-${fechaInicial}-${fechaFinal}.xlsx`);
  }

  comparativo(data: ComparativoVentasDashboard, actual: DetalleVentaDashboard[], anterior: DetalleVentaDashboard[], enfoque: DashboardEnfoqueFecha): void {
    this.validar(actual, data.Actual.VentaTotal, data.Actual.Documentos, data.Actual.CostoHistorico, data.Actual.VentaAnalizada, data.Actual.DocumentosSinCosto);
    this.validar(anterior, data.Anterior.VentaTotal, data.Anterior.Documentos, data.Anterior.CostoHistorico, data.Anterior.VentaAnalizada, data.Anterior.DocumentosSinCosto);
    for (const punto of data.Puntos) {
      const fecha = (v: DetalleVentaDashboard) => enfoque === 'Turno' ? v.FechaTrabajo : v.FechaEmision;
      const suma = (filas: DetalleVentaDashboard[], dia: string) => filas.filter(v => fecha(v) === dia).reduce((total, v) => total + v.TotalVenta, 0);
      if (Math.abs(suma(actual, punto.FechaActual) - punto.VentaActual) >= .011 || Math.abs(suma(anterior, punto.FechaAnterior) - punto.VentaAnterior) >= .011) throw new Error('DATA_CHANGED');
    }
    const libro = XLSX.utils.book_new();
    const t = (es: string, en: string) => this.etiqueta(es, en);
    const resumen: (string | number | null)[][] = [
      [this.textos.get('comparisonSales')],
      [t('Enfoque', 'Basis'), enfoque === 'Turno' ? t('Turno', 'Shift') : t('Fecha de venta', 'Sale date')],
      ['', this.textos.get('currentPeriod'), this.textos.get('previousPeriod'), t('Variación (%)', 'Change (%)')],
      [t('Desde', 'From'), data.FechaDesde, data.FechaDesdeAnterior],
      [t('Hasta', 'To'), data.FechaHasta, data.FechaHastaAnterior],
      [this.textos.get('sales'), data.Actual.VentaTotal, data.Anterior.VentaTotal, data.VariacionVentaPorcentaje],
      [this.textos.get('documentsCount'), data.Actual.Documentos, data.Anterior.Documentos, data.VariacionDocumentosPorcentaje],
      [this.textos.get('averageTicket'), data.Actual.TicketMedio, data.Anterior.TicketMedio, data.VariacionTicketPorcentaje],
      [this.textos.get('analyzedSales'), data.Actual.VentaAnalizada, data.Anterior.VentaAnalizada],
      [this.textos.get('historicalCost'), data.Actual.CostoHistorico, data.Anterior.CostoHistorico],
      [this.textos.get('grossMargin'), data.Actual.Margen, data.Anterior.Margen, data.VariacionMargenPorcentaje],
      [t('Documentos sin costo', 'Documents without cost'), data.Actual.DocumentosSinCosto, data.Anterior.DocumentosSinCosto]
    ];
    this.agregar(libro, t('Resumen', 'Summary'), resumen);
    this.detalle(libro, t('Periodo actual', 'Current period'), actual);
    this.detalle(libro, t('Periodo anterior', 'Previous period'), anterior);
    XLSX.writeFile(libro, `comparativo-ventas-${data.FechaDesde}-${data.FechaHasta}.xlsx`);
  }

  margen(data: EvolucionMargenDashboard, ventas: DetalleVentaDashboard[], enfoque: DashboardEnfoqueFecha): void {
    const fechas = new Set(data.Puntos.map(punto => punto.Fecha));
    if (ventas.some(v => !fechas.has(enfoque === 'Turno' ? v.FechaTrabajo : v.FechaEmision))) throw new Error('DATA_CHANGED');
    for (const punto of data.Puntos) {
      const filas = ventas.filter(v => (enfoque === 'Turno' ? v.FechaTrabajo : v.FechaEmision) === punto.Fecha);
      this.validar(filas, punto.VentaTotal, undefined, punto.CostoHistorico, punto.VentaAnalizada, punto.DocumentosSinCosto);
    }
    const t = (es: string, en: string) => this.etiqueta(es, en);
    const libro = XLSX.utils.book_new();
    const resumen: (string | number)[][] = [
      [this.textos.get('marginEvolution')],
      [t('Desde', 'From'), data.FechaDesde, t('Hasta', 'To'), data.FechaHasta],
      [t('Enfoque', 'Basis'), enfoque === 'Turno' ? t('Turno', 'Shift') : t('Fecha de venta', 'Sale date')],
      [this.textos.get('sales'), data.VentaTotal],
      [this.textos.get('analyzedSales'), data.VentaAnalizada],
      [this.textos.get('historicalCost'), data.CostoHistorico],
      [this.textos.get('grossMargin'), data.Margen],
      [t('Margen bruto (%)', 'Gross margin (%)'), data.MargenPorcentaje],
      [t('Ventas sin costo', 'Sales without cost'), data.VentaSinCosto],
      [t('Documentos sin costo', 'Documents without cost'), data.DocumentosSinCosto],
      [],
      [t('Fecha', 'Date'), this.textos.get('sales'), this.textos.get('analyzedSales'), this.textos.get('historicalCost'), this.textos.get('grossMargin'), t('Margen (%)', 'Margin (%)'), t('Ventas sin costo', 'Sales without cost'), t('Documentos sin costo', 'Documents without cost')],
      ...data.Puntos.map(p => [p.Fecha, p.VentaTotal, p.VentaAnalizada, p.CostoHistorico, p.Margen, p.MargenPorcentaje, p.VentaSinCosto, p.DocumentosSinCosto])
    ];
    this.agregar(libro, t('Resumen', 'Summary'), resumen);
    // Una hoja por fecha permite identificar los comprobantes de cada barra.
    for (const punto of data.Puntos) {
      const filas = ventas.filter(v => (enfoque === 'Turno' ? v.FechaTrabajo : v.FechaEmision) === punto.Fecha);
      if (filas.length) this.detalle(libro, punto.Fecha, filas);
    }
    XLSX.writeFile(libro, `venta-costo-margen-${data.FechaDesde}-${data.FechaHasta}.xlsx`);
  }

  private validar(ventas: DetalleVentaDashboard[], total: number, documentos: number | undefined, costo: number, analizada: number, sinCosto: number): void {
    const suma = (fn: (v: DetalleVentaDashboard) => number) => ventas.reduce((s, v) => s + fn(v), 0);
    const igual = (a: number, b: number) => Math.abs(a - b) < 0.011;
    if (!igual(suma(v => v.TotalVenta), total) || !igual(suma(v => v.CostoHistorico), costo) ||
        !igual(suma(v => v.TieneDetalleCosto ? v.TotalVenta : 0), analizada) ||
        ventas.filter(v => !v.TieneDetalleCosto).length !== sinCosto ||
        (documentos != null && ventas.length !== documentos)) {
      throw new Error('DATA_CHANGED');
    }
  }

  private detalle(libro: XLSX.WorkBook, nombre: string, ventas: DetalleVentaDashboard[]): void {
    const t = (es: string, en: string) => this.etiqueta(es, en);
    const rows: (string | number)[][] = [[t('ID venta', 'Sale ID'), t('Fecha de venta', 'Sale date'), t('Fecha del turno', 'Shift date'), t('Documento', 'Document'), t('Serie', 'Series'), t('Número', 'Number'), t('Turno', 'Shift'), t('Canal', 'Channel'), t('Moneda', 'Currency'), this.textos.get('sales'), t('Costo disponible', 'Cost available'), this.textos.get('analyzedSales'), this.textos.get('historicalCost'), this.textos.get('grossMargin')]];
    for (const v of ventas) rows.push([v.IdVenta, v.FechaEmision, v.FechaTrabajo, v.TipoDocumento, v.Serie, v.NumeroDocumento, v.NroTurno, v.CanalVenta, v.IdMoneda, v.TotalVenta, v.TieneDetalleCosto ? t('Sí', 'Yes') : t('No', 'No'), v.TieneDetalleCosto ? v.TotalVenta : 0, v.CostoHistorico, v.TieneDetalleCosto ? v.TotalVenta - v.CostoHistorico : 0]);
    const total = (column: number) => rows.slice(1).reduce((sum, row) => sum + Number(row[column]), 0);
    rows.push([t('TOTAL', 'TOTAL'), '', '', '', '', '', '', '', '', total(9), '', total(11), total(12), total(13)]);
    const hoja = this.agregar(libro, nombre, rows);
    hoja['!autofilter'] = { ref: `A1:N${ventas.length + 1}` };
    for (let fila = 2; fila <= rows.length; fila++) {
      for (const col of ['J', 'L', 'M', 'N']) if (hoja[`${col}${fila}`]) hoja[`${col}${fila}`].z = '#,##0.00';
    }
  }

  private agregar(libro: XLSX.WorkBook, nombre: string, filas: (string | number | null)[][]): XLSX.WorkSheet {
    const hoja = XLSX.utils.aoa_to_sheet(filas);
    hoja['!cols'] = Array.from({ length: Math.max(...filas.map(f => f.length), 1) }, () => ({ wch: 22 }));
    XLSX.utils.book_append_sheet(libro, hoja, nombre);
    return hoja;
  }

  private etiqueta(es: string, en: string): string {
    return this.textos.culture.startsWith('es') ? es : en;
  }
}
