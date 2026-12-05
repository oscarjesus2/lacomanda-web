import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from 'src/app/interfaces/apirResponse.interface';
import {
  ConsultarCpeEnvioMonitorRequest,
  CpeEnvioMonitorResultado,
  ReintentarEnviosCpeResultado,
} from 'src/app/models/cpe-envio-monitor.models';
import { environment } from 'src/environments/environment';
import { ClienteCorreccionVenta } from 'src/app/interfaces/correccion-venta.interface';

@Injectable({ providedIn: 'root' })
export class CpeEnvioMonitorService {
  private readonly basePath = `${environment.apiUrl}/administracion/envios-cpe`;

  constructor(private readonly http: HttpClient) {}

  get(
    request: ConsultarCpeEnvioMonitorRequest,
  ): Observable<ApiResponse<CpeEnvioMonitorResultado>> {
    let params = new HttpParams()
      .set('FechaDesde', request.FechaDesde)
      .set('FechaHasta', request.FechaHasta);

    if (request.Busqueda?.trim()) {
      params = params.set('Busqueda', request.Busqueda.trim());
    }

    return this.http.get<ApiResponse<CpeEnvioMonitorResultado>>(
      this.basePath,
      { params },
    );
  }

  reintentar(
    idVentas: number[],
    operacion: 'EMISION' | 'ANULACION',
  ): Observable<ApiResponse<ReintentarEnviosCpeResultado>> {
    return this.http.post<ApiResponse<ReintentarEnviosCpeResultado>>(
      `${this.basePath}/reintentos`,
      { IdVentas: idVentas, Operacion: operacion },
    );
  }

  corregirRuc(idVenta: number, ruc: string, razonSocial: string): Observable<ApiResponse<boolean>> {
    return this.http.post<ApiResponse<boolean>>(
      `${environment.apiUrl}/notificaciones/comprobantes-fiscales-pendientes/${idVenta}/corregir-ruc`,
      { Ruc: ruc, RazonSocial: razonSocial },
    );
  }

  receptor(idVenta: number): Observable<ApiResponse<ClienteCorreccionVenta>> {
    return this.http.get<ApiResponse<ClienteCorreccionVenta>>(
      `${environment.apiUrl}/notificaciones/comprobantes-fiscales-pendientes/${idVenta}/receptor`,
    );
  }
}
