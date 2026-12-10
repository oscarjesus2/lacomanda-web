import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { ApiResponse } from '../interfaces/apirResponse.interface';

export interface FormatoComanda {
  Fuente: string;
  TamanoTexto: number;
  TamanoArea: number;
  TamanoDestino: number;
  TamanoObservacion: number;
}

export const FORMATO_COMANDA_PREDETERMINADO: FormatoComanda = {
  Fuente: 'Verdana', TamanoTexto: 8, TamanoArea: 10, TamanoDestino: 13, TamanoObservacion: 8,
};

@Injectable({ providedIn: 'root' })
export class FormatoComandaService {
  private readonly url = `${environment.apiUrl}/configuracion/formato-comanda`;
  constructor(private readonly http: HttpClient) {}

  obtener() { return this.http.get<ApiResponse<FormatoComanda>>(this.url); }
  obtenerFuentes() { return this.http.get<ApiResponse<string[]>>(`${this.url}/fuentes`); }
  guardar(formato: FormatoComanda) { return this.http.put<ApiResponse<FormatoComanda>>(this.url, formato); }
  vistaPrevia(formato: FormatoComanda) {
    return this.http.post(`${this.url}/vista-previa`, formato, { responseType: 'blob' });
  }
}
