import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import Swal from 'sweetalert2';
import { DashboardEnfoqueFecha } from '../models/dashboard-filtro.models';
import { MetodosPagoDashboard } from '../models/dashboard-ejecutivo.models';
import { ventadiariasemanalmensual } from '../models/ventadiariasemanalmensual.models';
import { DashboardReportesService, DetalleVentaOperativa } from './dashboard-reportes.service';
import { TenantTextCatalogService } from './localization/tenant-text-catalog.service';

type TipoOperativo = 'ventas' | 'canal' | 'popularidad' | 'horas';
type Fila = (string | number | null)[];

@Injectable({ providedIn: 'root' })
export class ExportarReportesOperativosService {
  constructor(private readonly api: DashboardReportesService, private readonly textos: TenantTextCatalogService) {}

  async operativo(tipo: TipoOperativo, inicio: string, fin: string, enfoque: DashboardEnfoqueFecha,
    datos: ventadiariasemanalmensual[], opcion: string | number, vigente: () => boolean): Promise<void> {
    try {
      const resumen = datos.map(d => ({ ...d }));
      const libro = XLSX.utils.book_new();
      const t = (es: string, en: string) => this.t(es, en);
      const titulos = { ventas: t('Ventas por período', 'Sales by period'), canal: t('Canales de venta', 'Sales channels'), popularidad: t('Popularidad de platos', 'Dish popularity'), horas: t('Horas pico', 'Peak hours') };
      const seleccion = tipo === 'horas'
        ? this.textos.get(Number(opcion) === 1 ? 'afternoon' : Number(opcion) === 2 ? 'night' : 'lateNight')
        : tipo === 'popularidad' ? `${this.textos.get('top')} ${opcion}`
          : tipo === 'ventas' ? this.textos.get(opcion === 'diarias' ? 'daily' : opcion === 'semanales' ? 'weekly' : 'monthly')
            : t('Todos', 'All');
      const filasResumen: Fila[] = [[titulos[tipo]], [t('Desde', 'From'), inicio, t('Hasta', 'To'), fin],
        [t('Enfoque', 'Basis'), enfoque === 'Turno' ? t('Turno', 'Shift') : t('Fecha de venta', 'Sale date')],
        [t('Selección', 'Selection'), seleccion], [],
        [t('Grupo', 'Group'), t('Importe', 'Amount'), t('Cantidad', 'Quantity'), t('Registros', 'Entries')],
        ...resumen.map(d => [tipo === 'popularidad' ? d.Producto : d.Agrupado, d.Total, d.Cantidad ?? 0, d.Transacciones ?? 0])];
      this.hoja(libro, t('Resumen', 'Summary'), filasResumen);

      if (tipo === 'horas') {
        const detalle = await firstValueFrom(this.api.obtenerDetalleHoras(inicio, fin, enfoque, Number(opcion)));
        if (!vigente()) throw new Error('DATA_CHANGED');
        const grupos = [...new Set(detalle.map(d => d.HoraGrafico))].sort((a, b) => a - b);
        if (grupos.length !== resumen.length) throw new Error('DATA_CHANGED');
        grupos.forEach((hora, i) => {
          const filas = detalle.filter(d => d.HoraGrafico === hora);
          this.validar(filas.reduce((s, d) => s + d.Subtotal, 0), resumen[i].Total);
          if (filas.length !== resumen[i].Transacciones) throw new Error('DATA_CHANGED');
        });
        const filas: Fila[] = [[t('Hora del gráfico (UTC)', 'Chart hour (UTC)'), t('Fecha local', 'Local date'), t('Pedido', 'Order'), t('Cuenta', 'Account'), t('Ítem', 'Item'), t('Producto ID', 'Product ID'), t('Producto', 'Product'), t('Venta ID', 'Sale ID'), t('Cantidad', 'Quantity'), t('Precio', 'Price'), t('Importe', 'Amount')],
          ...detalle.map(d => [d.HoraGrafico, new Date(d.FechaPedidoUtc).toLocaleString(this.textos.culture), d.IdPedido, d.Cuenta, d.Item, d.IdProducto, d.Producto, d.IdVenta, d.Cantidad, d.Precio, d.Subtotal])];
        this.hoja(libro, t('Detalle pedidos', 'Order details'), this.totales(filas, [8, 10]), true, true);
      } else {
        const ventas = await firstValueFrom(this.api.obtenerDetalleOperativo(inicio, fin, enfoque));
        if (!vigente()) throw new Error('DATA_CHANGED');
        if (tipo === 'popularidad') this.productos(libro, ventas, resumen);
        else this.ventas(libro, ventas, resumen, tipo, String(opcion));
      }
      XLSX.writeFile(libro, `${tipo}-${inicio}-${fin}.xlsx`);
    } catch {
      await Swal.fire(this.textos.get('exportExcelErrorTitle'), this.textos.get('exportExcelError'), 'error');
    }
  }

  async pagos(data: MetodosPagoDashboard, enfoque: DashboardEnfoqueFecha, vigente: () => boolean): Promise<void> {
    try {
      const detalle = await firstValueFrom(this.api.obtenerDetallePagos(data.FechaDesde, data.FechaHasta, enfoque));
      if (!vigente() || detalle.length !== data.CantidadPagos) throw new Error('DATA_CHANGED');
      this.validar(detalle.reduce((s, p) => s + p.Neto, 0), data.TotalNetoMonedaBase);
      this.validar(detalle.reduce((s, p) => s + p.Vuelto, 0), data.TotalVueltoMonedaBase);
      if (detalle.filter(p => p.MontoRecibido == null).length !== data.PagosSinDesgloseOriginal) throw new Error('DATA_CHANGED');
      for (const metodo of data.Metodos) {
        const pagos = detalle.filter(p => p.IdTipoPago === metodo.IdTipoPago);
        if (pagos.length !== metodo.CantidadPagos) throw new Error('DATA_CHANGED');
        if (pagos.filter(p => p.MontoRecibido == null).length !== metodo.PagosSinDesgloseOriginal) throw new Error('DATA_CHANGED');
        this.validar(pagos.reduce((s, p) => s + p.Neto, 0), metodo.NetoMonedaBase);
      }
      for (const moneda of data.Monedas) {
        const pagos = detalle.filter(p => p.IdMoneda === moneda.IdMoneda);
        if (pagos.length !== moneda.CantidadPagos) throw new Error('DATA_CHANGED');
        this.validar(pagos.reduce((s, p) => s + p.Neto, 0), moneda.NetoMonedaBase);
        this.validar(pagos.reduce((s, p) => s + p.MontoPagado, 0), moneda.EquivalenteMonedaBase);
        this.validar(pagos.reduce((s, p) => s + p.Vuelto, 0), moneda.VueltoMonedaBase);
        this.validar(pagos.reduce((s, p) => s + (p.MontoRecibido ?? 0), 0), moneda.MontoRecibido);
        if (pagos.filter(p => p.MontoRecibido == null).length !== moneda.PagosSinDesgloseOriginal) throw new Error('DATA_CHANGED');
        const cambios = pagos.filter(p => p.TipoCambio != null);
        if (!cambios.length ? moneda.TipoCambioPromedio != null : moneda.TipoCambioPromedio == null || Math.abs(cambios.reduce((s, p) => s + p.TipoCambio!, 0) / cambios.length - moneda.TipoCambioPromedio) > .00011) throw new Error('DATA_CHANGED');
      }
      const t = (es: string, en: string) => this.t(es, en);
      const libro = XLSX.utils.book_new();
      this.hoja(libro, t('Resumen', 'Summary'), [[this.textos.get('paymentDistribution')], [t('Desde', 'From'), data.FechaDesde, t('Hasta', 'To'), data.FechaHasta], [t('Enfoque', 'Basis'), enfoque], [t('Neto', 'Net'), data.TotalNetoMonedaBase], [t('Vuelto', 'Change'), data.TotalVueltoMonedaBase], [t('Pagos', 'Payments'), data.CantidadPagos], [t('Sin importe original', 'Without original amount'), data.PagosSinDesgloseOriginal], [], [t('Método', 'Method'), t('Neto', 'Net'), t('Pagos', 'Payments'), '%', t('Sin importe original', 'Without original amount')], ...data.Metodos.map(m => [m.TipoPago, m.NetoMonedaBase, m.CantidadPagos, m.Porcentaje, m.PagosSinDesgloseOriginal])]);
      this.hoja(libro, t('Divisas', 'Currencies'), [[t('Moneda', 'Currency'), t('Símbolo', 'Symbol'), t('Recibido', 'Received'), t('Equivalente', 'Equivalent'), t('Vuelto', 'Change'), t('Neto', 'Net'), t('Tipo de cambio medio', 'Average exchange rate'), t('Pagos', 'Payments'), t('Sin importe original', 'Without original amount')], ...data.Monedas.map(m => [m.Moneda, m.Simbolo, m.MontoRecibido, m.EquivalenteMonedaBase, m.VueltoMonedaBase, m.NetoMonedaBase, m.TipoCambioPromedio, m.CantidadPagos, m.PagosSinDesgloseOriginal])], true);
      const filasPagos: Fila[] = [[t('Pago ID', 'Payment ID'), t('Venta ID', 'Sale ID'), t('Fecha venta', 'Sale date'), t('Fecha turno', 'Shift date'), t('Serie', 'Series'), t('Número', 'Number'), t('Método', 'Method'), t('Moneda', 'Currency'), t('Recibido original', 'Original amount'), t('Tipo de cambio', 'Exchange rate'), t('Equivalente base', 'Base equivalent'), t('Vuelto base', 'Base change'), t('Neto base', 'Base net')], ...detalle.map(p => [p.IdPago, p.IdVenta, p.FechaVenta, p.FechaTurno, p.Serie, p.NumeroDocumento, p.TipoPago, p.IdMoneda, p.MontoRecibido, p.TipoCambio, p.MontoPagado, p.Vuelto, p.Neto])];
      this.hoja(libro, t('Detalle pagos', 'Payment details'), this.totales(filasPagos, [10, 11, 12]), true, true);
      XLSX.writeFile(libro, `pagos-${data.FechaDesde}-${data.FechaHasta}.xlsx`);
    } catch {
      await Swal.fire(this.textos.get('exportExcelErrorTitle'), this.textos.get('exportExcelError'), 'error');
    }
  }

  private ventas(libro: XLSX.WorkBook, ventas: DetalleVentaOperativa[], resumen: ventadiariasemanalmensual[], tipo: 'ventas' | 'canal', opcion: string): void {
    const grupo = (v: DetalleVentaOperativa) => tipo === 'canal' ? v.Canal : opcion === 'semanales' ? v.Semana : opcion === 'mensuales' ? v.Mes : v.Dia;
    const nombres = new Set(ventas.map(grupo));
    if (nombres.size !== resumen.length) throw new Error('DATA_CHANGED');
    for (const r of resumen) {
      const filas = ventas.filter(v => grupo(v) === r.Agrupado);
      if (filas.length !== r.Transacciones) throw new Error('DATA_CHANGED');
      this.validar(filas.reduce((s, v) => s + v.Total, 0), r.Total);
    }
    const t = (es: string, en: string) => this.t(es, en);
    const filas: Fila[] = [[t('Grupo', 'Group'), t('Venta ID', 'Sale ID'), t('Fecha venta', 'Sale date'), t('Fecha turno', 'Shift date'), t('Turno', 'Shift'), t('Serie', 'Series'), t('Número', 'Number'), t('Canal', 'Channel'), t('Moneda', 'Currency'), t('Total', 'Total')], ...ventas.map(v => [grupo(v), v.IdVenta, v.FechaVenta, v.FechaTurno, v.NumeroTurno, v.Serie, v.NumeroDocumento, v.Canal, v.Moneda, v.Total])];
    this.hoja(libro, t('Detalle ventas', 'Sales details'), this.totales(filas, [9]), true, true);
  }

  private productos(libro: XLSX.WorkBook, ventas: DetalleVentaOperativa[], resumen: ventadiariasemanalmensual[]): void {
    const ids = new Set(resumen.map(r => r.IdProducto));
    if (ids.has(undefined) || ids.size !== resumen.length) throw new Error('DATA_CHANGED');
    const productos = ventas.flatMap(v => v.Productos.map(p => ({ ...p, venta: v })));
    for (const r of resumen) {
      const filas = productos.filter(p => p.IdProducto === r.IdProducto && p.Producto === r.Producto);
      this.validar(filas.reduce((s, p) => s + p.Subtotal, 0), r.Total);
      if (filas.reduce((s, p) => s + p.Cantidad, 0) !== r.Cantidad) throw new Error('DATA_CHANGED');
    }
    const t = (es: string, en: string) => this.t(es, en);
    const filas: Fila[] = [[t('Producto ID', 'Product ID'), t('Producto', 'Product'), t('Venta ID', 'Sale ID'), t('Fecha venta', 'Sale date'), t('Fecha turno', 'Shift date'), t('Serie', 'Series'), t('Número', 'Number'), t('Canal', 'Channel'), t('Ítem', 'Item'), t('Cantidad', 'Quantity'), t('Precio', 'Price'), t('Subtotal', 'Subtotal')], ...productos.filter(p => ids.has(p.IdProducto)).map(p => [p.IdProducto, p.Producto, p.venta.IdVenta, p.venta.FechaVenta, p.venta.FechaTurno, p.venta.Serie, p.venta.NumeroDocumento, p.venta.Canal, p.Item, p.Cantidad, p.Precio, p.Subtotal])];
    this.hoja(libro, t('Detalle productos', 'Product details'), this.totales(filas, [9, 11]), true, true);
  }

  private totales(filas: Fila[], columnas: number[]): Fila[] {
    const total: Fila = Array(filas[0].length).fill('');
    total[0] = 'TOTAL';
    for (const columna of columnas) total[columna] = filas.slice(1).reduce((s, fila) => s + Number(fila[columna] ?? 0), 0);
    return [...filas, total];
  }

  private hoja(libro: XLSX.WorkBook, nombre: string, filas: Fila[], filtro = false, totales = false): void {
    const hoja = XLSX.utils.aoa_to_sheet(filas);
    hoja['!cols'] = Array.from({ length: Math.max(...filas.map(f => f.length), 1) }, () => ({ wch: 22 }));
    if (filtro && filas.length) hoja['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: filas.length - 1 - (totales ? 1 : 0), c: filas[0].length - 1 } }) };
    XLSX.utils.book_append_sheet(libro, hoja, nombre);
  }

  private validar(real: number, esperado: number): void {
    if (Math.abs(real - esperado) > .011) throw new Error('DATA_CHANGED');
  }

  private t(es: string, en: string): string { return this.textos.culture.startsWith('es') ? es : en; }
}
