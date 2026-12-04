import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ApiResponse } from '../interfaces/apirResponse.interface';
import {
  ComparativoVentasDashboard,
  EvolucionMargenDashboard,
  MetodosPagoDashboard
} from '../models/dashboard-ejecutivo.models';
import { DashboardEnfoqueFecha } from '../models/dashboard-filtro.models';

@Injectable({ providedIn: 'root' })
export class DashboardReportesService {
  private readonly baseUrl = `${environment.apiUrl}/dashboard-reportes`;

  constructor(private readonly http: HttpClient) {}

  obtenerDetalleOperativo(fechaDesde: string, fechaHasta: string, enfoque: DashboardEnfoqueFecha): Observable<DetalleVentaOperativa[]> {
    return this.http.get<ApiResponse<DetalleVentaOperativa[]>>(`${this.baseUrl}/detalle-operativo/ventas`, { params: this.crearParametros(fechaDesde, fechaHasta, enfoque) }).pipe(map(r => r.Data));
  }

  obtenerDetalleHoras(fechaDesde: string, fechaHasta: string, enfoque: DashboardEnfoqueFecha, franja: number): Observable<DetalleHoraPico[]> {
    return this.http.get<ApiResponse<DetalleHoraPico[]>>(`${this.baseUrl}/detalle-operativo/horas-pico/${franja}`, { params: this.crearParametros(fechaDesde, fechaHasta, enfoque) }).pipe(map(r => r.Data));
  }

  obtenerDetallePagos(fechaDesde: string, fechaHasta: string, enfoque: DashboardEnfoqueFecha): Observable<DetallePago[]> {
    return this.http.get<ApiResponse<DetallePago[]>>(`${this.baseUrl}/detalle-pagos`, { params: this.crearParametros(fechaDesde, fechaHasta, enfoque) }).pipe(map(r => r.Data));
  }

  obtenerDetalleVentas(fechaDesde: string, fechaHasta: string, enfoque: DashboardEnfoqueFecha): Observable<DetalleVentaDashboard[]> {
    return this.http.get<ApiResponse<DetalleVentaDashboard[]>>(`${this.baseUrl}/detalle-ventas`, {
      params: this.crearParametros(fechaDesde, fechaHasta, enfoque)
    }).pipe(map(respuesta => respuesta.Data));
  }

  obtenerComparativoVentas(
    fechaDesde: string,
    fechaHasta: string,
    enfoque: DashboardEnfoqueFecha = 'FechaVenta'
  ): Observable<ComparativoVentasDashboard> {
    return this.http
      .get<ApiResponse<ComparativoVentasDashboard>>(
        `${this.baseUrl}/comparativo-ventas`,
        { params: this.crearParametros(fechaDesde, fechaHasta, enfoque) }
      )
      .pipe(map(respuesta => respuesta.Data));
  }

  obtenerEvolucionMargen(
    fechaDesde: string,
    fechaHasta: string,
    enfoque: DashboardEnfoqueFecha = 'FechaVenta'
  ): Observable<EvolucionMargenDashboard> {
    return this.http
      .get<ApiResponse<EvolucionMargenDashboard>>(
        `${this.baseUrl}/evolucion-margen`,
        { params: this.crearParametros(fechaDesde, fechaHasta, enfoque) }
      )
      .pipe(map(respuesta => respuesta.Data));
  }

  obtenerMetodosPago(
    fechaDesde: string,
    fechaHasta: string,
    enfoque: DashboardEnfoqueFecha = 'FechaVenta'
  ): Observable<MetodosPagoDashboard> {
    return this.http
      .get<ApiResponse<MetodosPagoDashboard>>(
        `${this.baseUrl}/metodos-pago`,
        { params: this.crearParametros(fechaDesde, fechaHasta, enfoque) }
      )
      .pipe(map(respuesta => respuesta.Data));
  }

  private crearParametros(
    fechaDesde: string,
    fechaHasta: string,
    enfoque: DashboardEnfoqueFecha
  ): HttpParams {
    return new HttpParams()
      .set('FechaDesde', fechaDesde)
      .set('FechaHasta', fechaHasta)
      .set('Enfoque', enfoque);
  }
}

export interface DetalleVentaDashboard {
  IdVenta: number;
  FechaEmision: string;
  FechaTrabajo: string;
  TipoDocumento: string;
  Serie: string;
  NumeroDocumento: number;
  NroTurno: number;
  CanalVenta: string;
  IdMoneda: string;
  TotalVenta: number;
  TieneDetalleCosto: boolean;
  CostoHistorico: number;
}

export interface DetalleVentaOperativa {
  IdVenta: number; FechaVenta: string; FechaTurno: string; NumeroTurno: number; Serie: string;
  NumeroDocumento: number; Canal: string; Moneda: string; Total: number; Dia: string; Semana: string; Mes: string;
  Productos: { IdProducto: number; Item: number; Producto: string; Cantidad: number; Precio: number; Subtotal: number }[];
}
export interface DetalleHoraPico {
  IdPedido: number; Cuenta: number; Item: number; IdProducto: number; IdVenta: number | null;
  Producto: string;
  FechaPedidoUtc: string; HoraGrafico: number; Cantidad: number; Precio: number; Subtotal: number;
}
export interface DetallePago {
  IdPago: number; IdVenta: number; FechaVenta: string; FechaTurno: string; Serie: string; NumeroDocumento: number;
  IdTipoPago: number; TipoPago: string; IdMoneda: string; MontoRecibido: number | null;
  TipoCambio: number | null; MontoPagado: number; Vuelto: number; Neto: number;
}
