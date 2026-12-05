import { Component, Inject, OnDestroy, OnInit, Optional } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Subscription } from 'rxjs';
import { ComprobanteFiscalPendiente } from 'src/app/models/comprobante-fiscal-pendiente.models';
import { SolicitudesAutorizacionRealtimeService } from 'src/app/services/solicitudes-autorizacion-realtime.service';
import { DialogCorregirVentaComponent } from '../dialog-corregir-venta/dialog-corregir-venta.component';
import { AeatEnvioMonitorService } from 'src/app/services/aeat-envio-monitor.service';
import { Notificar } from 'src/app/shared/notificaciones';
import { firstValueFrom } from 'rxjs';
import { CpeEnvioMonitorService } from 'src/app/services/cpe-envio-monitor.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-dialog-comprobantes-fiscales-pendientes',
  templateUrl: './dialog-comprobantes-fiscales-pendientes.component.html',
})
export class DialogComprobantesFiscalesPendientesComponent
implements OnInit, OnDestroy {
  comprobantes: ComprobanteFiscalPendiente[] = [];
  cargando = true;
  readonly procesando = new Set<number>();
  private subscription?: Subscription;

  constructor(
    private readonly dialogRef:
      MatDialogRef<DialogComprobantesFiscalesPendientesComponent>,
    private readonly dialog: MatDialog,
    private readonly notificaciones: SolicitudesAutorizacionRealtimeService,
    private readonly aeat: AeatEnvioMonitorService,
    private readonly cpe: CpeEnvioMonitorService,
    @Optional() @Inject(MAT_DIALOG_DATA) private readonly seleccion: { idVenta: number; idRegistroFiscal?: number | null } | null = null,
  ) {}

  ngOnInit(): void {
    this.subscription = this.notificaciones
      .comprobantesFiscalesPendientes$
      .subscribe(comprobantes => {
        this.comprobantes = comprobantes.filter(c => !this.seleccion || c.IdVenta === this.seleccion.idVenta
          && (!this.seleccion.idRegistroFiscal || c.IdRegistroFiscal === this.seleccion.idRegistroFiscal));
        this.cargando = false;
      });
    void this.notificaciones.sincronizarComprobantesFiscales();
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  async corregir(comprobante: ComprobanteFiscalPendiente): Promise<void> {
    if (comprobante.AccionCodigo === 'CORREGIR_RUC_1083') {
      await this.corregirRuc(comprobante);
      return;
    }
    if (comprobante.AccionCodigo.startsWith('REINTENTAR_ENVIO_')) {
      await this.reintentarEnvio(comprobante);
      return;
    }

    if (comprobante.AccionCodigo === 'SUBSANAR_REGISTRO') {
      await this.subsanarAeat(comprobante);
      return;
    }

    this.dialog.open(DialogCorregirVentaComponent, {
      width: 'min(1120px, 96vw)',
      maxWidth: '96vw',
      disableClose: true,
      data: {
        idVenta: comprobante.IdVenta,
        origenRechazoFiscal: true,
      },
    }).afterClosed().subscribe(resultado => {
      if (resultado?.actualizado) {
        void this.notificaciones.sincronizarComprobantesFiscales();
      }
    });
  }

  claveProcesamiento(comprobante: ComprobanteFiscalPendiente): number {
    return comprobante.IdRegistroFiscal ?? -comprobante.IdVenta;
  }

  private async corregirRuc(comprobante: ComprobanteFiscalPendiente): Promise<void> {
    const key = this.claveProcesamiento(comprobante);
    if (this.procesando.has(key)) return;
    this.procesando.add(key);
    try {
      const preparacion = await firstValueFrom(this.cpe.receptor(comprobante.IdVenta));
      if (!preparacion.Success || !preparacion.Data) return;
      const cliente = preparacion.Data;
      const resultado = await Swal.fire({
        title: `Corregir RUC de ${comprobante.NumeroDocumento}`,
        html: '<p>Comprueba el RUC y la razón social en SUNAT. Se conservará el número del comprobante.</p>' +
          '<label for="ruc-correccion">RUC correcto</label>' +
          '<input id="ruc-correccion" class="swal2-input" inputmode="numeric" maxlength="11" autocomplete="off">' +
          '<label for="razon-correccion">Razón social</label>' +
          '<input id="razon-correccion" class="swal2-input" maxlength="150" autocomplete="off">',
        showCancelButton: true,
        confirmButtonText: 'Corregir y enviar',
        cancelButtonText: 'Cancelar',
        didOpen: () => {
          const contenido = Swal.getHtmlContainer();
          const ruc = contenido?.querySelector<HTMLInputElement>('#ruc-correccion');
          const razon = contenido?.querySelector<HTMLInputElement>('#razon-correccion');
          if (ruc) ruc.value = cliente.NumeroIdentificacion ?? '';
          if (razon) razon.value = cliente.RazonSocial ?? '';
        },
        preConfirm: () => {
          const contenido = Swal.getHtmlContainer();
          const ruc = contenido?.querySelector<HTMLInputElement>('#ruc-correccion')?.value.trim() ?? '';
          const razonSocial = contenido?.querySelector<HTMLInputElement>('#razon-correccion')?.value.trim() ?? '';
          if (!/^\d{11}$/.test(ruc) || !razonSocial || ruc === cliente.NumeroIdentificacion?.trim()) {
            Swal.showValidationMessage('Ingresa un RUC diferente de 11 dígitos y la razón social.');
            return false;
          }
          return { ruc, razonSocial };
        },
      });
      if (!resultado.isConfirmed || !resultado.value) return;
      const response = await firstValueFrom(this.cpe.corregirRuc(
        comprobante.IdVenta, resultado.value.ruc, resultado.value.razonSocial));
      if (response.Success) {
        await Notificar.exito('Envío programado', 'El comprobante se enviará con el mismo número. Consulta la respuesta de SUNAT y, si ya lo entregaste, facilita la versión corregida al cliente.');
        await this.notificaciones.sincronizarComprobantesFiscales();
      }
    } catch {
      // El interceptor presenta los errores del backend.
    } finally {
      this.procesando.delete(key);
    }
  }

  private async subsanarAeat(
    comprobante: ComprobanteFiscalPendiente,
  ): Promise<void> {
    const idRegistro = comprobante.IdRegistroFiscal;
    if (!idRegistro || this.procesando.has(idRegistro)) {
      return;
    }

    const confirmado = await Notificar.confirmar({
      titulo: `Subsanar ${comprobante.NumeroDocumento}`,
      detalle:
        'Se generará un nuevo registro fiscal AEAT con el mismo número de factura. ' +
        'No se emitirá otro comprobante ni habrá que comunicar un correlativo nuevo al cliente.',
      textoConfirmar: 'Generar subsanación',
      textoCancelar: 'Cancelar',
    });
    if (!confirmado) {
      return;
    }

    this.procesando.add(idRegistro);
    try {
      const response = await firstValueFrom(this.aeat.subsanar(idRegistro));
      await Notificar.exito(
        'Subsanación programada',
        response.Message ||
          `El registro de ${comprobante.NumeroDocumento} quedó en cola.`,
      );
      await this.notificaciones.sincronizarComprobantesFiscales();
    } catch {
      // El interceptor presenta el mensaje preciso del backend.
    } finally {
      this.procesando.delete(idRegistro);
    }
  }

  private async reintentarEnvio(
    comprobante: ComprobanteFiscalPendiente,
  ): Promise<void> {
    const key = this.claveProcesamiento(comprobante);
    if (this.procesando.has(key)) {
      return;
    }

    const confirmado = await Notificar.confirmar({
      titulo: `Reintentar ${comprobante.NumeroDocumento}`,
      detalle:
        'El error técnico agotó los intentos automáticos. ' +
        'Se programará un nuevo intento sin cambiar el comprobante ni su correlativo.',
      textoConfirmar: 'Reintentar envío',
      textoCancelar: 'Cancelar',
    });
    if (!confirmado) {
      return;
    }

    this.procesando.add(key);
    try {
      const request = comprobante.SistemaFiscal === 'AEAT'
        ? this.aeat.reintentar(
          [comprobante.IdVenta],
          comprobante.OperacionCodigo === 'ANULACION'
            ? 'ANULACION'
            : 'ALTA',
        )
        : this.cpe.reintentar(
          [comprobante.IdVenta],
          comprobante.OperacionCodigo === 'ANULACION'
            ? 'ANULACION'
            : 'EMISION',
        );
      const response = await firstValueFrom(request);
      if ((response.Data?.Encolados ?? 0) > 0) {
        await Notificar.exito(
          'Reintento programado',
          `El envío de ${comprobante.NumeroDocumento} quedó nuevamente en cola.`,
        );
      } else {
        await Notificar.advertencia(
          'No se reencoló el comprobante',
          'Su estado cambió o ya existe un envío activo. Actualiza la bandeja.',
        );
      }
      await this.notificaciones.sincronizarComprobantesFiscales();
    } catch {
      // El interceptor presenta el mensaje preciso del backend.
    } finally {
      this.procesando.delete(key);
    }
  }

  cerrar(): void {
    this.dialogRef.close();
  }
}
