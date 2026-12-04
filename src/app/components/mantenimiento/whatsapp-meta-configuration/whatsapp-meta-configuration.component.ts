import { Component, OnInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { ConfiguracionWhatsAppMeta, WhatsappMetaConfiguracionService } from 'src/app/services/whatsapp-meta-configuracion.service';

@Component({
  selector: 'app-whatsapp-meta-configuration',
  templateUrl: './whatsapp-meta-configuration.component.html',
})
export class WhatsappMetaConfigurationComponent implements OnInit {
  configuration: ConfiguracionWhatsAppMeta | null = null;
  active = false;
  apiVersion = '';
  phoneNumberId = '';
  templateName = '';
  templateLanguage = 'es';
  accessToken = '';
  loading = false;
  saving = false;

  constructor(
    private readonly service: WhatsappMetaConfiguracionService,
    private readonly dialogRef: MatDialogRef<WhatsappMetaConfigurationComponent>,
  ) {}

  ngOnInit(): void {
    this.loading = true;
    this.service.obtener().pipe(finalize(() => this.loading = false)).subscribe({
      next: response => this.apply(response.Data),
      error: error => this.showError(error),
    });
  }

  get readyToSave(): boolean {
    return !this.active || (!!this.apiVersion.trim() && !!this.phoneNumberId.trim()
      && !!this.templateName.trim() && !!this.templateLanguage.trim()
      && (!!this.accessToken.trim() || !!this.configuration?.TokenConfigurado));
  }

  save(): void {
    if (!this.readyToSave) { return; }
    this.saving = true;
    this.service.guardar({
      Activa: this.active,
      ApiVersion: this.apiVersion.trim(),
      PhoneNumberId: this.phoneNumberId.trim(),
      TemplateName: this.templateName.trim(),
      TemplateLanguage: this.templateLanguage.trim(),
      AccessToken: this.accessToken.trim() || undefined,
    }).pipe(finalize(() => this.saving = false)).subscribe({
      next: response => {
        this.apply(response.Data);
        this.accessToken = '';
        Swal.fire('Configuración guardada', this.active ? 'WhatsApp está activado para este negocio.' : 'WhatsApp está desactivado para este negocio.', 'success');
      },
      error: error => this.showError(error),
    });
  }

  close(): void { this.dialogRef.close(); }

  private apply(config: ConfiguracionWhatsAppMeta): void {
    this.configuration = config;
    this.active = config.Activa;
    this.apiVersion = config.ApiVersion;
    this.phoneNumberId = config.PhoneNumberId;
    this.templateName = config.TemplateName;
    this.templateLanguage = config.TemplateLanguage;
  }

  private showError(error: any): void {
    Swal.fire('Configuración de WhatsApp', error?.error?.Message || error?.error?.message || 'No se pudo completar la operación.', 'error');
  }
}
