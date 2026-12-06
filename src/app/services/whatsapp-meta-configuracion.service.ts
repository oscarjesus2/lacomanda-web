import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { ApiResponse } from '../interfaces/apirResponse.interface';

export interface ConfiguracionWhatsAppMeta {
  Activa: boolean;
  ApiVersion: string;
  PhoneNumberId: string;
  TemplateName: string;
  TemplateLanguage: string;
  TokenConfigurado: boolean;
  Parametros: string[];
  CamposDisponibles: CampoWhatsApp[];
}

export interface CampoWhatsApp {
  Codigo: string;
  Nombre: string;
  Grupo: string;
}

export interface ActualizarConfiguracionWhatsAppMeta {
  Activa: boolean;
  ApiVersion: string;
  PhoneNumberId: string;
  TemplateName: string;
  TemplateLanguage: string;
  AccessToken?: string;
  Parametros: string[];
}

@Injectable({ providedIn: 'root' })
export class WhatsappMetaConfiguracionService {
  private readonly url = `${environment.apiUrl}/configuracion/whatsapp-meta`;

  constructor(private readonly http: HttpClient) {}

  obtener() {
    return this.http.get<ApiResponse<ConfiguracionWhatsAppMeta>>(this.url);
  }

  guardar(request: ActualizarConfiguracionWhatsAppMeta) {
    return this.http.put<ApiResponse<ConfiguracionWhatsAppMeta>>(this.url, request);
  }

  probar(telefono: string, configuracion: ActualizarConfiguracionWhatsAppMeta) {
    return this.http.post<ApiResponse<boolean>>(`${this.url}/probar`, { Telefono: telefono, Configuracion: configuracion });
  }
}
