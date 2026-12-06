import { Component, OnInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { CampoWhatsApp, ConfiguracionWhatsAppMeta, WhatsappMetaConfiguracionService } from 'src/app/services/whatsapp-meta-configuracion.service';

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
  parametros: string[] = [];
  campos: CampoWhatsApp[] = [];
  telefonoPrueba = '';
  testing = false;
  private testedSignature = '';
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
      && (!!this.accessToken.trim() || !!this.configuration?.TokenConfigurado))
      && this.parametros.every(campo => !!campo)
      && (!this.active || this.testedSignature === this.signature());
  }

  get readyToTest(): boolean {
    return !!this.apiVersion.trim() && !!this.phoneNumberId.trim() && !!this.templateName.trim()
      && !!this.templateLanguage.trim() && (!!this.accessToken.trim() || !!this.configuration?.TokenConfigurado)
      && this.parametros.every(campo => !!campo) && /^\+[1-9]\d{7,14}$/.test(this.telefonoPrueba.trim());
  }

  test(): void {
    if (!this.readyToTest || this.testing) { return; }
    const signature = this.signature();
    this.testedSignature = '';
    this.testing = true;
    this.service.probar(this.telefonoPrueba.trim(), this.buildRequest()).pipe(finalize(() => this.testing = false)).subscribe({
      next: () => {
        Swal.fire({
          title: '¿Llegó el mensaje de prueba?',
          text: 'Meta aceptó el envío. Comprueba en el teléfono indicado que llegaron el mensaje y el PDF de ejemplo.',
          icon: 'question',
          showCancelButton: true,
          confirmButtonText: 'Sí, llegó',
          cancelButtonText: 'No llegó',
        }).then(result => {
          if (result.isConfirmed && signature === this.signature()) { this.testedSignature = signature; }
        });
      },
      error: error => this.showError(error),
    });
  }

  private signature(): string {
    const request = this.buildRequest();
    return JSON.stringify([request.ApiVersion, request.PhoneNumberId, request.TemplateName,
      request.TemplateLanguage, request.AccessToken, request.Parametros, this.telefonoPrueba.trim()]);
  }

  private buildRequest() {
    return {
      Activa: this.active,
      ApiVersion: this.apiVersion.trim(),
      PhoneNumberId: this.phoneNumberId.trim(),
      TemplateName: this.templateName.trim(),
      TemplateLanguage: this.templateLanguage.trim(),
      AccessToken: this.accessToken.trim() || undefined,
      Parametros: [...this.parametros],
    };
  }

  addParameter(): void {
    if (this.parametros.length < 30) { this.parametros.push(''); }
  }

  removeParameter(index: number): void { this.parametros.splice(index, 1); }

  trackParameter(index: number): number { return index; }

  save(): void {
    if (!this.readyToSave) { return; }
    this.saving = true;
    this.service.guardar(this.buildRequest()).pipe(finalize(() => this.saving = false)).subscribe({
      next: response => {
        this.apply(response.Data);
        this.accessToken = '';
        this.testedSignature = '';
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
    this.parametros = [...(config.Parametros ?? [])];
    this.campos = config.CamposDisponibles ?? [];
  }

  private showError(error: any): void {
    Swal.fire('Configuración de WhatsApp', error?.error?.Message || error?.error?.message || 'No se pudo completar la operación.', 'error');
  }
}
