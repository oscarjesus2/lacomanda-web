import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from "@angular/common/http";
import { catchError, Observable, throwError } from 'rxjs';
import { ventadiariasemanalmensual } from '../models/ventadiariasemanalmensual.models';
import { environment } from 'src/environments/environment';
import { EstadoEnvioComprobante, InformeContableInterface, ResultadoEnvioComprobanteCorreo, VentasDTO, VentasInterface } from '../interfaces/ventas.interface';
import { Venta } from '../models/venta.models';
import { Cliente } from '../models/cliente.models';
import { PedidoCab } from '../models/pedido.models';
import { PedidoDet } from '../models/pedidodet.models';
import { Pago } from '../models/pago.models';
import { ApiResponse } from '../interfaces/apirResponse.interface';
import { DescuentoCodigo } from '../models/descuentocodigo.models';
import { ImpresionDTO } from '../interfaces/impresionDTO.interface';
import {
    PlanCorreccionVenta,
    PreparacionCorreccionVenta,
    ResultadoAnulacionDocumentoVenta,
    ResultadoCorreccionVenta,
    SolicitudAnulacionDocumentoVenta,
    SolicitudCorreccionVenta
} from '../interfaces/correccion-venta.interface';
import { DashboardEnfoqueFecha } from '../models/dashboard-filtro.models';
import { AnulacionDashboard } from '../models/anulacion-dashboard.models';

@Injectable({
    providedIn: 'root'
})
export class VentaService {
    private basePath = environment.apiUrl + '/venta/';

    constructor(private http: HttpClient) { }
    getVentasPorCanal(fechaInicial: string, fechaFinal: string, enfoque: DashboardEnfoqueFecha = 'FechaVenta'): Observable<ventadiariasemanalmensual[]> {
        return this.http.get<ventadiariasemanalmensual[]>(this.basePath+ 'VentasPorCanal/' + fechaInicial + '/' + fechaFinal, { params: { enfoque } });
    }

    getVentaDiariasSemanalMensual(tipo: number, fechaInicial: string, fechaFinal: string, enfoque: DashboardEnfoqueFecha = 'FechaVenta'): Observable<ventadiariasemanalmensual[]> {
        return this.http.get<ventadiariasemanalmensual[]>(this.basePath+ 'DiariasSemanalMensual/' + tipo  + '/' + fechaInicial + '/' + fechaFinal, { params: { enfoque } });
    }

    getProductosMasVendidos(top: number, fechaInicial: string, fechaFinal: string, enfoque: DashboardEnfoqueFecha = 'FechaVenta'): Observable<ventadiariasemanalmensual[]> {
        return this.http.get<ventadiariasemanalmensual[]>(this.basePath+ 'ProductosMasVendidos/' + top  + '/' + fechaInicial + '/' + fechaFinal, { params: { enfoque } });
    }

    getVentasHoraPico(tipo: number, fechaInicial: string, fechaFinal: string, enfoque: DashboardEnfoqueFecha = 'FechaVenta'): Observable<ventadiariasemanalmensual[]> {
        return this.http.get<ventadiariasemanalmensual[]>(this.basePath+ 'VentasHoraPico/' + tipo  + '/' + fechaInicial + '/' + fechaFinal, { params: { enfoque } });
    }

    getAnulaciones(fechaInicial: string, fechaFinal: string, enfoque: DashboardEnfoqueFecha = 'FechaVenta'): Observable<AnulacionDashboard[]> {
      return this.http.get<AnulacionDashboard[]>(this.basePath+ 'Anulaciones/'  + fechaInicial + '/' + fechaFinal, { params: { enfoque } });
    }

    getListadoVentas(
        fechaDesde: string,
        fechaHasta: string,
        incluirExpress: boolean,
        estado?: number,
        estadoPago?: number,
    ): Observable<VentasInterface[]> {
        let params = new HttpParams()
            .set('fechaDesde', fechaDesde)
            .set('fechaHasta', fechaHasta)
            .set('incluirExpress', incluirExpress);
        if (estado) {
            params = params.set('estado', estado);
        }
        if (estadoPago) {
            params = params.set('estadoPago', estadoPago);
        }
        return this.http.get<VentasInterface[]>(this.basePath + 'Listado', { params });
    }

    descargarArchivoComprobante(idVenta: number, formato: 'pdf' | 'xml'): Observable<Blob> {
        return this.http.get(
            `${this.basePath}${idVenta}/archivo/${formato}`,
            { responseType: 'blob' }
        );
    }

    enviarComprobantePorCorreo(
        idVenta: number
    ): Observable<ApiResponse<ResultadoEnvioComprobanteCorreo>> {
        return this.http.post<ApiResponse<ResultadoEnvioComprobanteCorreo>>(
            `${this.basePath}${idVenta}/enviar-correo`,
            {}
        );
    }

    consultarEnviosComprobante(idVenta: number): Observable<EstadoEnvioComprobante[]> {
        return this.http.get<EstadoEnvioComprobante[]>(`${this.basePath}${idVenta}/envios-comprobante`);
    }

    reintentarEnvioComprobante(idVenta: number, idEnvio: string): Observable<void> {
        return this.http.post<void>(`${this.basePath}${idVenta}/envios-comprobante/${idEnvio}/reintentar`, {});
    }

    getInformeContable(fechaInicial: string, fechaFinal: string, serie: string, tipoDoc: string): Observable<InformeContableInterface[]> {
        return this.http.get<InformeContableInterface[]>(this.basePath+ 'InformeContableVenta/' + fechaInicial + '/' + fechaFinal+ '/' + serie+ '/' + tipoDoc);
    }

    anularDocumentoVenta(
        idVenta: number,
        solicitud: SolicitudAnulacionDocumentoVenta
    ): Observable<ApiResponse<ResultadoAnulacionDocumentoVenta>> {
        const url = `${this.basePath}anulardocumentoventa/${idVenta}`;
        return this.http.put<ApiResponse<ResultadoAnulacionDocumentoVenta>>(url, solicitud);
    }
      
  
    guardarDocumentoVenta(
        idTipoPedido: string,
        venta: Venta,
        cliente: Cliente | null,
        pedidoCab: PedidoCab,
        listaDescuentoCodigo: DescuentoCodigo[],
        listaPago: Pago[],
        bTurnoIndependiente: boolean,
        usarClienteGenerico: boolean,
        confirmarEmisionSinConfiguracionSunat = false,
        correoComprobante: string | null = null,
        telefonoComprobante: string | null = null,
        identificadorDispositivo: string | null = null,
    ): Observable<ApiResponse<ImpresionDTO[]>> {

        const body = {
            IdTipoPedido: idTipoPedido,
            venta: venta,
            cliente: usarClienteGenerico ? null : cliente,
            pedidoCab: pedidoCab,
            listaDescuentoCodigo: listaDescuentoCodigo,
            listaPago: listaPago,
            bTurnoIndependiente: bTurnoIndependiente,
            usarClienteGenerico: usarClienteGenerico,
            confirmarEmisionSinConfiguracionSunat:
                confirmarEmisionSinConfiguracionSunat,
            CorreoComprobante: correoComprobante,
            TelefonoComprobante: telefonoComprobante,
            IdentificadorDispositivo: identificadorDispositivo,
        };

        return this.http.post<ApiResponse<ImpresionDTO[]>>(this.basePath + 'grabardocumentoventa', body);
    }

    getVentasTurno(idTurno: number): Observable<ApiResponse<VentasDTO[]>> 
    {
        return this.http.get<ApiResponse<VentasDTO[]>>(`${this.basePath}GetVentasPorTurno/${idTurno}`);
    }

    getVentasTragoGratisTurno(idTurno: number): Observable<ApiResponse<VentasDTO[]>> 
    {
        return this.http.get<ApiResponse<VentasDTO[]>>(`${this.basePath}GetVentasTragoGratisPorTurno/${idTurno}`);
    }

    getImpresionComprobanteVenta(idventa: number, tipoFormato: number): Observable<ApiResponse<ImpresionDTO[]>> 
    {
        return this.http.get<ApiResponse<ImpresionDTO[]>>(`${this.basePath}ImpresionComprobanteVenta/${idventa}/${tipoFormato}`);
    }

    prepararCorreccionVenta(idVenta: number): Observable<ApiResponse<PreparacionCorreccionVenta>> {
        return this.http.get<ApiResponse<PreparacionCorreccionVenta>>(
            `${this.basePath}correccion/${idVenta}`
        );
    }

    planificarCorreccionVenta(
        idVenta: number,
        solicitud: SolicitudCorreccionVenta
    ): Observable<ApiResponse<PlanCorreccionVenta>> {
        return this.http.post<ApiResponse<PlanCorreccionVenta>>(
            `${this.basePath}correccion/${idVenta}/plan`,
            solicitud
        );
    }

    aplicarCorreccionVenta(
        idVenta: number,
        solicitud: SolicitudCorreccionVenta
    ): Observable<ApiResponse<ResultadoCorreccionVenta>> {
        return this.http.post<ApiResponse<ResultadoCorreccionVenta>>(
            `${this.basePath}correccion/${idVenta}`,
            solicitud
        );
    }

    private isBase64(str: string): boolean {
        try {
          return btoa(atob(str)) === str;
        } catch (err) {
          return false;
        }
      }
    
    async showPDF(ByteTicket: any): Promise<boolean> {
        try {
          if (this.isBase64(ByteTicket)) {
            const byteCharacters = atob(ByteTicket);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
              byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], { type: 'application/pdf' });
      
            const pdfUrl = URL.createObjectURL(blob); // Crea una URL del objeto Blob
      
            // Abre el PDF en una nueva ventana o pestaña
            window.open(pdfUrl, '_blank');
      
            console.log('PDF mostrado en pantalla');
            return true;
      
          } else {
            console.error("Error: ByteTicket no está codificado correctamente en base64");
            return false;
          }
      
        } catch (error) {
          console.error('Error al mostrar el PDF:', error);
          return false;
        }
      }
}
