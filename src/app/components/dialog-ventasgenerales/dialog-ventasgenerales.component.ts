import { Component, OnInit, ViewChild } from '@angular/core';
import { formatDate } from '@angular/common';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { NgxSpinnerService } from 'ngx-spinner';
import { firstValueFrom } from 'rxjs';
import { finalize } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { CARACTERISTICAS_LICENCIA } from 'src/app/constants/caracteristicas-licencia';
import { EstadoPagoVentaEnum, NivelUsuarioEnum } from 'src/app/enums/enum';
import { ApiResponse } from 'src/app/interfaces/apirResponse.interface';
import { ImpresionDTO } from 'src/app/interfaces/impresionDTO.interface';
import { VentasInterface } from 'src/app/interfaces/ventas.interface';
import { ConfiguracionService } from 'src/app/services/configuracion.service';
import { LicenciaTenantService } from 'src/app/services/licencia-tenant.service';
import { TenantTextCatalogService } from 'src/app/services/localization/tenant-text-catalog.service';
import { ReprintFormatService } from 'src/app/services/reprint-format.service';
import { StorageService } from 'src/app/services/storage.service';
import { VentaService } from 'src/app/services/venta.service';
import { VentasGeneralesExcelService } from 'src/app/services/ventas-generales-excel.service';
import { Notificar } from 'src/app/shared/notificaciones';
import { DialogCorregirVentaComponent } from '../dialog-corregir-venta/dialog-corregir-venta.component';
import { DialogEmitirVentaComponent } from '../dialog-emitir-venta/dialog-emitir-venta.component';

@Component({
  selector: 'app-dialog-ventasgenerales',
  templateUrl: './dialog-ventasgenerales.component.html',
  styleUrls: ['./dialog-ventasgenerales.component.css'],
})
export class DialogVentasgeneralesComponent implements OnInit {
  readonly estadoPagoVenta = EstadoPagoVentaEnum;

  @ViewChild(MatPaginator)
  set matPaginator(paginator: MatPaginator | undefined) {
    this.paginator = paginator;
    this.dataSource.paginator = paginator ?? null;
  }

  @ViewChild(MatSort)
  set matSort(sort: MatSort | undefined) {
    this.dataSource.sort = sort ?? null;
  }

  private paginator?: MatPaginator;
  private consultaAplicada?: {
    fechaDesde: string;
    fechaHasta: string;
    estado: number;
    estadoPago: number;
    incluirExpress: boolean;
  };
  ventas: VentasInterface[] = [];
  dataSource = new MatTableDataSource<VentasInterface>([]);
  displayedColumns = [
    'Documento',
    'FechaVenta',
    'Caja',
    'Cliente',
    'TipoDocumento',
    'Total',
    'FechaRegistroUtc',
    'EstadoPago',
    'EstadoDescripcion',
    'EstadoFiscalDescripcion',
    'acciones',
  ];

  ventaSeleccionada: VentasInterface | null = null;
  fechaDesde = this.fechaLocalActual();
  fechaHasta = this.fechaLocalActual();
  incluirVentasExpress = false;
  textoFiltro = '';
  estadoSeleccionado = 0;
  estadoPagoSeleccionado = 0;
  tipoDocumentoSeleccionado = '';
  cajaSeleccionada = '';
  procesando = true;
  procesandoAccion = false;
  comprobantesHabilitados = false;
  ventaDirectaHabilitada = false;
  correccionHabilitada = false;
  cuotaComprobantesAgotada = false;

  constructor(
    public dialogRef: MatDialogRef<DialogVentasgeneralesComponent>,
    private readonly ventaService: VentaService,
    private readonly spinnerService: NgxSpinnerService,
    private readonly dialog: MatDialog,
    private readonly texts: TenantTextCatalogService,
    private readonly licenciaTenantService: LicenciaTenantService,
    private readonly configuracionService: ConfiguracionService,
    private readonly reprintFormat: ReprintFormatService,
    private readonly storageService: StorageService,
    private readonly excel: VentasGeneralesExcelService,
  ) {
    this.dataSource.filterPredicate = (venta, filtro) => [
      venta.Documento, venta.Cliente, venta.NumeroIdentificacion, venta.Caja,
      venta.TipoDocumento, venta.EstadoDescripcion, venta.EstadoPago,
      venta.EstadoFiscalDescripcion, venta.Moneda, venta.Total,
      venta.FechaVenta, this.formatearFechaFiltro(venta.FechaVenta, 'dd/MM/yyyy'),
      venta.FechaRegistroUtc, this.formatearFechaFiltro(venta.FechaRegistroUtc, 'dd/MM/yyyy HH:mm'),
    ].some(valor => this.normalizar(valor).includes(filtro));
    this.dataSource.sortingDataAccessor = (venta, columna) => {
      if (columna === 'FechaRegistroUtc') {
        return venta.FechaRegistroUtc ? Date.parse(venta.FechaRegistroUtc) || 0 : 0;
      }
      const valor = (venta as unknown as Record<string, unknown>)[columna];
      return typeof valor === 'number' ? valor : this.normalizar(valor);
    };
  }

  ngOnInit(): void {
    this.licenciaTenantService.obtenerEstado().subscribe(estado => {
      this.comprobantesHabilitados = this.licenciaTenantService.evaluar(
        estado,
        CARACTERISTICAS_LICENCIA.OperacionComprobantes,
      );
      this.ventaDirectaHabilitada = this.licenciaTenantService.evaluar(
        estado,
        CARACTERISTICAS_LICENCIA.VentasDirecta,
      );
      if (this.comprobantesHabilitados) this.cargarCuotaComprobantes();
      this.correccionHabilitada = this.licenciaTenantService.evaluar(
        estado,
        [
          CARACTERISTICAS_LICENCIA.OperacionComprobantes,
          CARACTERISTICAS_LICENCIA.VentasCorreccionDocumentos,
        ],
      );
    });
    this.loadVentas();
  }

  get tiposDocumento(): string[] {
    return [...new Set(this.ventas.map(venta => venta.TipoDocumento).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
  }

  get cajas(): string[] {
    return [...new Set(this.ventas.map(venta => venta.Caja).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
  }

  get totalGenerados(): number {
    return this.dataSource.filteredData.filter(venta => venta.Estado === 1).length;
  }

  get totalNoVigentes(): number {
    return this.dataSource.filteredData.filter(venta => venta.Estado !== 1).length;
  }

  get totalAtencionFiscal(): number {
    return this.dataSource.filteredData.filter(venta =>
      venta.EstadoFiscal === 2 || venta.EstadoFiscal === 7).length;
  }

  loadVentas(): void {
    if (!this.fechasValidas()) {
      void Swal.fire(
        this.texts.get('validation'),
        this.texts.get('invalidSalesDateRange'),
        'warning',
      );
      return;
    }

    this.procesando = true;
    this.ventaSeleccionada = null;
    const consulta = {
      fechaDesde: this.fechaDesde,
      fechaHasta: this.fechaHasta,
      estado: this.estadoSeleccionado,
      estadoPago: this.estadoPagoSeleccionado,
      incluirExpress: this.incluirVentasExpress,
    };
    this.ventaService.getListadoVentas(
      consulta.fechaDesde,
      consulta.fechaHasta,
      consulta.incluirExpress,
      consulta.estado || undefined,
      consulta.estadoPago || undefined,
    ).pipe(finalize(() => (this.procesando = false)))
      .subscribe({
        next: data => {
          this.consultaAplicada = consulta;
          this.ventas = data ?? [];
          this.ajustarFiltrosDisponibles();
          this.aplicarFiltro();
        },
        error: () => {
          this.consultaAplicada = undefined;
          this.ventas = [];
          this.aplicarFiltro();
        },
      });
  }

  exportarExcel(): void {
    const consulta = this.consultaAplicada;
    if (!consulta || this.procesando || this.procesandoAccion || !this.dataSource.filteredData.length) return;
    try {
      const ventas = [...this.dataSource.filteredData];
      const ordenadas = this.dataSource.sort
        ? this.dataSource.sortData(ventas, this.dataSource.sort)
        : ventas;
      this.excel.descargar(ordenadas, {
        fechaDesde: consulta.fechaDesde,
        fechaHasta: consulta.fechaHasta,
        estadoConsultado: this.descripcionEstado(consulta.estado),
        pagoConsultado: this.descripcionEstadoPago(consulta.estadoPago),
        pagoFiltrado: this.descripcionEstadoPago(this.estadoPagoSeleccionado),
        incluirExpress: consulta.incluirExpress,
        tipoDocumento: this.tipoDocumentoSeleccionado || this.texts.get('allDocumentTypes'),
        caja: this.cajaSeleccionada || this.texts.get('allRegisters'),
        busqueda: this.textoFiltro.trim(),
      });
    } catch {
      void Swal.fire(this.texts.get('exportExcelErrorTitle'), this.texts.get('salesExcelExportError'), 'error');
    }
  }

  private descripcionEstado(estado: number): string {
    switch (estado) {
      case 1: return this.texts.get('generated');
      case 2: return this.texts.get('voided');
      case 3: return this.texts.get('replaced');
      case 4: return this.texts.get('rectified');
      default: return this.texts.get('allStates');
    }
  }

  private descripcionEstadoPago(estado: number): string {
    if (estado === EstadoPagoVentaEnum.Pagada) return this.texts.get('paid');
    if (estado === EstadoPagoVentaEnum.Pendiente) return this.texts.get('pending');
    return this.texts.get('allPaymentStates');
  }

  aplicarFiltro(): void {
    this.dataSource.data = this.ventas.filter(venta => {
      const coincideTipo = !this.tipoDocumentoSeleccionado
        || venta.TipoDocumento === this.tipoDocumentoSeleccionado;
      const coincideCaja = !this.cajaSeleccionada
        || venta.Caja === this.cajaSeleccionada;
      const coincideEstadoPago = !this.estadoPagoSeleccionado
        || venta.IdEstadoPago === this.estadoPagoSeleccionado;
      return coincideTipo && coincideCaja && coincideEstadoPago;
    });
    this.aplicarBusqueda(this.textoFiltro);
  }

  aplicarBusqueda(valor: string): void {
    this.dataSource.filter = this.normalizar(valor);
    this.paginator?.firstPage();
  }

  limpiarBusqueda(): void {
    this.textoFiltro = '';
    this.aplicarBusqueda('');
  }

  limpiarFiltros(): void {
    const hoy = this.fechaLocalActual();
    this.fechaDesde = hoy;
    this.fechaHasta = hoy;
    this.estadoSeleccionado = 0;
    this.estadoPagoSeleccionado = 0;
    this.tipoDocumentoSeleccionado = '';
    this.cajaSeleccionada = '';
    this.incluirVentasExpress = false;
    this.loadVentas();
  }

  trackVenta(_: number, venta: VentasInterface): number {
    return venta.IdVenta;
  }

  seleccionarVenta(row: VentasInterface): void {
    this.ventaSeleccionada = row;
  }

  onNoClick(): void {
    if (!this.procesando && !this.procesandoAccion) this.dialogRef.close();
  }

  esDocumentoActivo(venta: VentasInterface | null): boolean {
    return venta?.Estado === 1;
  }

  tieneCorreoValido(venta: VentasInterface | null): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(venta?.ClienteCorreo?.trim() ?? '');
  }

  claseEstado(venta: VentasInterface): string {
    return venta.Estado === 1 ? 'success' : 'danger';
  }

  claseEstadoFiscal(venta: VentasInterface): string {
    if (venta.EstadoFiscal === 3 || venta.EstadoFiscal === 4) return 'success';
    if (venta.EstadoFiscal === 2 || venta.EstadoFiscal === 7) return 'danger';
    if (venta.EstadoFiscal === 1 || venta.EstadoFiscal === 5) return 'info';
    return 'neutral';
  }

  claseEstadoPago(venta: VentasInterface): string {
    return venta.IdEstadoPago === EstadoPagoVentaEnum.Pagada
      ? 'success'
      : 'warning';
  }

  OpenDialogEmitirVenta(): void {
    if (!this.ventaDirectaHabilitada || this.cuotaComprobantesAgotada) {
      void Swal.fire(
        this.texts.get('attention'),
        this.cuotaComprobantesAgotada
          ? 'La licencia alcanzó el máximo mensual de comprobantes.'
          : 'La licencia actual no incluye ventas directas desde Administración.',
        'warning',
      );
      return;
    }

    const dialogRef = this.dialog.open(DialogEmitirVentaComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '1100px',
      maxWidth: '96vw',
    });
    dialogRef.afterClosed().subscribe(() => {
      this.cargarCuotaComprobantes();
      this.loadVentas();
    });
  }

  corregirVenta(): void {
    const venta = this.ventaSeleccionada;
    if (!venta || !this.esDocumentoActivo(venta)) return;
    if (!this.esAdministrador()) {
      void Swal.fire(
        this.texts.get('attention'),
        this.texts.get('noPermissionEnterAdminKey'),
        'error',
      );
      return;
    }

    const dialogRef = this.dialog.open(DialogCorregirVentaComponent, {
      width: '92vw',
      maxWidth: '1120px',
      data: {
        idVenta: venta.IdVenta,
      },
    });
    dialogRef.afterClosed().subscribe(result => {
      if (result?.actualizado) this.loadVentas();
    });
  }

  async descargarArchivo(formato: 'pdf' | 'xml'): Promise<void> {
    const venta = this.ventaSeleccionada;
    if (!venta) return;
    const formatoImpresion = formato === 'pdf'
      ? await this.reprintFormat.choose()
      : null;
    if (formato === 'pdf' && formatoImpresion === null) return;

    this.procesandoAccion = true;
    this.spinnerService.show();
    try {
      let blob: Blob;
      let nombreArchivo: string;
      if (formato === 'pdf') {
        const response = await firstValueFrom(
          this.ventaService.getImpresionComprobanteVenta(
            venta.IdVenta,
            formatoImpresion!,
          ),
        );
        if (!response.Success || !response.Data?.length) {
          throw new Error(response.Message || 'No se pudo generar el comprobante.');
        }
        blob = this.pdfBase64ABlob(response.Data[0].Documento);
        nombreArchivo = `${venta.Documento}-${formatoImpresion === 2 ? 'A4' : 'ticket'}.pdf`;
      } else {
        blob = await firstValueFrom(
          this.ventaService.descargarArchivoComprobante(venta.IdVenta, formato),
        );
        nombreArchivo = `${venta.Documento}.xml`;
      }
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombreArchivo;
      enlace.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      await Swal.fire(this.texts.get('error'), String(error), 'error');
    } finally {
      this.procesandoAccion = false;
      this.spinnerService.hide();
    }
  }

  private pdfBase64ABlob(documento: string): Blob {
    const bytes = Uint8Array.from(atob(documento), caracter => caracter.charCodeAt(0));
    return new Blob([bytes], { type: 'application/pdf' });
  }

  async enviarPorCorreo(): Promise<void> {
    const venta = this.ventaSeleccionada;
    if (!venta) return;
    if (!this.tieneCorreoValido(venta)) {
      await Swal.fire(
        this.texts.get('validation'),
        this.texts.get('customerWithoutValidEmail'),
        'warning',
      );
      return;
    }

    const confirmacion = await Swal.fire({
      title: this.texts.get('sendReceiptByEmail'),
      text: this.texts.get('confirmReceiptEmail', {
        email: venta.ClienteCorreo ?? '',
      }),
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: this.texts.get('send'),
      cancelButtonText: this.texts.get('cancel'),
    });
    if (!confirmacion.isConfirmed) return;

    this.procesandoAccion = true;
    this.spinnerService.show();
    try {
      const response = await firstValueFrom(
        this.ventaService.enviarComprobantePorCorreo(venta.IdVenta),
      );
      await Swal.fire(
        this.texts.get('sent'),
        this.texts.get('receiptEmailSent', { email: response.Data.Correo }),
        'success',
      );
    } finally {
      this.procesandoAccion = false;
      this.spinnerService.hide();
    }
  }

  async consultarEnviosComprobante(): Promise<void> {
    const venta = this.ventaSeleccionada;
    if (!venta) return;
    this.procesandoAccion = true;
    try {
      const envios = await firstValueFrom(this.ventaService.consultarEnviosComprobante(venta.IdVenta));
      const etiquetas = {
        Procesado: this.texts.get('receiptDeliveryProcessed'),
        Pendiente: this.texts.get('receiptDeliveryPending'),
        Reintentando: this.texts.get('receiptDeliveryRetrying'),
        Agotado: this.texts.get('receiptDeliveryFailed'),
        ConfiguracionPendiente: this.texts.get('receiptDeliveryConfigurationPending'),
      };
      const nombreCanal = (canal: string) => canal === 'whatsapp' ? 'WhatsApp' : this.texts.get('email');
      const detalle = envios.length
        ? envios.map(envio => `${nombreCanal(envio.Canal)}: ${etiquetas[envio.Estado]}`).join('\n')
        : this.texts.get('receiptNoDeliveries');
      const agotados = envios.filter(envio => envio.Estado === 'Agotado' || envio.Estado === 'ConfiguracionPendiente');
      if (!agotados.length) {
        await Swal.fire(this.texts.get('receiptDeliveryStatus'), detalle, 'info');
        return;
      }

      const opciones = Object.fromEntries(agotados.map(envio => [envio.Id, nombreCanal(envio.Canal)]));
      const respuesta = await Swal.fire({
        title: this.texts.get('receiptDeliveryStatus'),
        text: detalle,
        icon: 'warning',
        input: 'select',
        inputOptions: opciones,
        showCancelButton: true,
        confirmButtonText: this.texts.get('receiptRetryDelivery'),
        cancelButtonText: this.texts.get('cancel'),
      });
      if (respuesta.isConfirmed && respuesta.value) {
        await firstValueFrom(this.ventaService.reintentarEnvioComprobante(venta.IdVenta, respuesta.value));
        await Swal.fire(this.texts.get('receiptDeliveryStatus'), this.texts.get('receiptDeliveryPending'), 'success');
      }
    } finally {
      this.procesandoAccion = false;
    }
  }

  async reImprimirDocumento(): Promise<void> {
    const venta = this.ventaSeleccionada;
    if (!venta) return;
    const formato = await this.reprintFormat.choose();
    if (formato === null) return;

    this.procesandoAccion = true;
    this.spinnerService.show();
    try {
      const response: ApiResponse<ImpresionDTO[]> = await firstValueFrom(
        this.ventaService.getImpresionComprobanteVenta(venta.IdVenta, formato),
      );
      if (!response.Success) throw new Error(response.Message);
      for (const documento of response.Data) {
        await this.ventaService.showPDF(documento.Documento);
      }
    } catch (error) {
      await Swal.fire(this.texts.get('error'), String(error), 'error');
    } finally {
      this.procesandoAccion = false;
      this.spinnerService.hide();
    }
  }

  async anularDocumento(): Promise<void> {
    const venta = this.ventaSeleccionada;
    if (!venta || !this.esDocumentoActivo(venta)) return;
    if (!this.esAdministrador()) {
      void Notificar.advertencia(
        this.texts.get('void'),
        this.texts.get('onlyAdminCanVoidDocuments'),
      );
      return;
    }

    const motivo = await Swal.fire({
      title: this.texts.get('confirmVoidDocument', { document: venta.Documento }),
      text: this.texts.get('actionCannotBeUndone'),
      input: 'textarea',
      inputLabel: this.texts.get('voidReason'),
      inputPlaceholder: this.texts.get('voidReasonPlaceholder'),
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: this.texts.get('yesVoid'),
      cancelButtonText: this.texts.get('noCancel'),
      inputValidator: value => value.trim().length >= 3
        ? undefined
        : this.texts.get('enterVoidReasonMsg'),
    });
    if (!motivo.isConfirmed) return;

    const documentoOtorgado = await this.solicitarEstadoEntregaDocumento();
    if (documentoOtorgado === undefined) return;

    this.procesandoAccion = true;
    this.spinnerService.show();
    try {
      const response = await firstValueFrom(
        this.ventaService.anularDocumentoVenta(venta.IdVenta, {
          Motivo: String(motivo.value).trim(),
          AnularPedido: true,
          DocumentoOtorgado: documentoOtorgado,
        }),
      );
      await Notificar.exito(
        this.texts.get('voided'),
        response.Data?.Mensaje || this.texts.get('documentVoidedSuccessfully'),
      );
      this.loadVentas();
    } finally {
      this.procesandoAccion = false;
      this.spinnerService.hide();
    }
  }

  private cargarCuotaComprobantes(): void {
    this.licenciaTenantService.obtenerCuotaComprobantes().subscribe({
      next: cuota => (this.cuotaComprobantesAgotada = cuota.Agotada),
      error: () => (this.cuotaComprobantesAgotada = false),
    });
  }

  private async solicitarEstadoEntregaDocumento(): Promise<boolean | null | undefined> {
    let paisISO2 = this.configuracionService.snapshot?.PaisISO2?.toUpperCase();
    if (!paisISO2) {
      try {
        paisISO2 = (await firstValueFrom(this.configuracionService.get()))
          ?.PaisISO2?.toUpperCase();
      } catch {
        await Swal.fire(
          this.texts.get('error'),
          this.texts.get('couldNotDetermineFiscalCountry'),
          'error',
        );
        return undefined;
      }
    }

    if (paisISO2 !== 'PE') return null;
    const result = await Swal.fire({
      title: this.texts.get('documentDeliveredQuestion'),
      text: this.texts.get('documentDeliveredExplanation'),
      icon: 'question',
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: this.texts.get('documentDeliveredYes'),
      denyButtonText: this.texts.get('documentDeliveredNo'),
      cancelButtonText: this.texts.get('cancel'),
      allowOutsideClick: false,
    });
    return result.isDismissed ? undefined : result.isConfirmed;
  }

  private fechasValidas(): boolean {
    return !!this.fechaDesde && !!this.fechaHasta
      && this.fechaDesde <= this.fechaHasta;
  }

  private ajustarFiltrosDisponibles(): void {
    if (this.tipoDocumentoSeleccionado
        && !this.tiposDocumento.includes(this.tipoDocumentoSeleccionado)) {
      this.tipoDocumentoSeleccionado = '';
    }
    if (this.cajaSeleccionada && !this.cajas.includes(this.cajaSeleccionada)) {
      this.cajaSeleccionada = '';
    }
  }

  private esAdministrador(): boolean {
    const nivel = this.storageService.getCurrentUser().IdNivel;
    return nivel === NivelUsuarioEnum.Administrador
      || nivel === NivelUsuarioEnum.Gerente;
  }

  private formatearFechaFiltro(value: string | null | undefined, formato: string): string {
    if (!value || Number.isNaN(Date.parse(value))) return '';
    return formatDate(value, formato, 'en-US');
  }

  private normalizar(value: unknown): string {
    return String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase()
      .trim();
  }

  private fechaLocalActual(): string {
    const hoy = new Date();
    const year = hoy.getFullYear();
    const month = String(hoy.getMonth() + 1).padStart(2, '0');
    const day = String(hoy.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
