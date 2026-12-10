import { Component, OnInit, ViewChild } from '@angular/core';
import { NgForm } from '@angular/forms';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { finalize } from 'rxjs/operators';
import Swal from 'sweetalert2';

import { Estacion } from 'src/app/models/estacion.models';
import { CajaDto } from 'src/app/models/caja.models';
import { ApiResponse } from 'src/app/interfaces/apirResponse.interface';
import { EstacionTipoEnum } from 'src/app/enums/enum';
import { EstacionService } from 'src/app/services/estacion.service';
import { AreaImpresionService } from 'src/app/services/area-impresion.service';
import { AreaImpresion } from 'src/app/models/area-impresion.models';
import { CajaService } from 'src/app/services/caja.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { TenantTextCatalogService } from 'src/app/services/localization/tenant-text-catalog.service';
import { DeviceIdentifierService } from 'src/app/services/device-identifier.service';
import { EstacionSessionRealtimeService } from 'src/app/services/estacion-session-realtime.service';
import { LicenciaTenantService } from 'src/app/services/licencia-tenant.service';
import { CARACTERISTICAS_LICENCIA } from 'src/app/constants/caracteristicas-licencia';
import { AreaAlmacenService } from 'src/app/services/area-almacen.service';
import { SubAreaAlmacenService } from 'src/app/services/sub-area-almacen.service';
import { AreaAlmacen } from 'src/app/models/receta.models';
import { SubAreaAlmacen } from 'src/app/models/almacen-maestro.models';
import { forkJoin } from 'rxjs';
import { Notificar } from 'src/app/shared/notificaciones';
import { DeviceCapabilitiesService } from 'src/app/services/device-capabilities.service';
import { DispositivoTipoEnum } from 'src/app/models/device.models';
import {
  EstadoImpresion,
  EstadoImpresionService,
} from 'src/app/services/estado-impresion.service';

@Component({
  selector: 'app-estacion-mantenimiento',
  templateUrl: './estacion-mantenimiento.component.html',
  styleUrls: ['./estacion-mantenimiento.component.css']
})
export class EstacionMantenimientoComponent implements OnInit {
  @ViewChild('estacionForm') estacionForm: NgForm;
  @ViewChild(MatPaginator) set paginator(value: MatPaginator) {
    if (value) this.filteredEstaciones.paginator = value;
  }

  estacion: Estacion = new Estacion();
  estaciones: Estacion[] = [];
  filteredEstaciones = new MatTableDataSource<Estacion>([]);
  filtro = '';
  showForm = false;
  guardando = false;
  comprobandoQzVinculacion = false;
  identificadorPendiente = '';
  tipoDispositivoPendiente = DispositivoTipoEnum.DESCONOCIDO;
  licenciaAlmacenVerificada = false;
  almacenHabilitado = false;
  catalogoAlmacenCargado = false;
  cargandoDescargasStock = false;
  descargaStockHabilitada = false;
  limiteEstaciones: number | null = null;
  areasAlmacen: AreaAlmacen[] = [];
  subAreasAlmacen: SubAreaAlmacen[] = [];
  descargasStockPorArea: Record<number, number | null> = {};

  listCajas: CajaDto[] = [];
  areasImpresion: AreaImpresion[] = [];
  tipos: ReadonlyArray<{ value: EstacionTipoEnum; label: string }> = [];
  displayedColumns: string[] = ['descripcion', 'identificadorUnico', 'caja', 'tipo', 'actions'];
  cajaMap: Record<number, string> = {};
  tipoMap: Record<number, string> = {};

  constructor(
    private readonly dialogRef: MatDialogRef<EstacionMantenimientoComponent>,
    private readonly estacionService: EstacionService,
    private readonly cajaService: CajaService,
    private readonly spinner: NgxSpinnerService,
    private readonly textCatalog: TenantTextCatalogService,
    private readonly deviceIdentifier: DeviceIdentifierService,
    private readonly realtime: EstacionSessionRealtimeService,
    private readonly licenciaTenantService: LicenciaTenantService,
    private readonly areaAlmacenService: AreaAlmacenService,
    private readonly subAreaAlmacenService: SubAreaAlmacenService,
    private readonly deviceCapabilities: DeviceCapabilitiesService,
    private readonly estadoImpresion: EstadoImpresionService,
    private readonly router: Router,
    private readonly areaImpresionService: AreaImpresionService,
  ) {}

  ngOnInit(): void {
    this.inicializarTipos();
    this.licenciaTenantService.tieneCaracteristica(
      CARACTERISTICAS_LICENCIA.OperacionCocina,
    ).subscribe(habilitada => {
      if (habilitada) {
        this.tipos = [...this.tipos, { value: EstacionTipoEnum.COCINA, label: 'Preparación' }];
      }
    });
    this.areaImpresionService.listar().subscribe({
      next: areas => this.areasImpresion = areas,
      error: () => Notificar.informacion('Áreas de impresión', 'No se pudieron cargar las áreas de impresión.', 'warning'),
    });
    this.cargarEstaciones();
    this.cargarCajas();
    this.cargarLicenciaAlmacen();
    this.licenciaTenantService
      .obtenerLimite(CARACTERISTICAS_LICENCIA.LimiteEstaciones)
      .subscribe(limite => (this.limiteEstaciones = limite));
  }

  get esEsteDispositivo(): boolean {
    const actual = this.deviceIdentifier.getIdentifier();
    return !!actual && this.sonIguales(actual, this.estacion.IdentificadorUnico);
  }

  get esPreparacion(): boolean {
    return this.estacion.Tipo === EstacionTipoEnum.COCINA;
  }

  get esCaja(): boolean {
    return this.estacion.Tipo === EstacionTipoEnum.CAJA;
  }

  get areaComprobanteSeleccionada(): number {
    return this.estacion.IdAreaImpresionComprobante ?? 0;
  }

  set areaComprobanteSeleccionada(valor: number) {
    this.estacion.IdAreaImpresionComprobante = valor > 0 ? valor : null;
  }

  alCambiarTipo(): void {
    if (!this.esPreparacion) this.estacion.IdsAreasPreparacion = [];
    if (!this.esCaja) this.estacion.IdAreaImpresionComprobante = null;
  }

  get seVincularaEsteDispositivo(): boolean {
    return !!this.identificadorPendiente;
  }

  get tipoDispositivoVinculacion(): DispositivoTipoEnum {
    if (this.seVincularaEsteDispositivo) {
      return this.tipoDispositivoPendiente;
    }
    if (this.esEsteDispositivo) {
      return this.deviceCapabilities.getDeviceType();
    }
    if (this.muestraRequisitoQzParaVincular) {
      return this.deviceCapabilities.getDeviceType();
    }
    return this.estacion.TipoDispositivo
      ?? DispositivoTipoEnum.DESCONOCIDO;
  }

  get recomiendaAgenteVinculacion(): boolean {
    return !this.esPreparacion
      && (this.esEsteDispositivo || this.seVincularaEsteDispositivo)
      && this.deviceCapabilities.requiresRemotePrintAgent(
        this.tipoDispositivoVinculacion,
      );
  }

  get muestraRequisitoQzParaVincular(): boolean {
    return !this.esPreparacion
      && !this.esEsteDispositivo
      && !this.seVincularaEsteDispositivo
      && this.deviceCapabilities.getDeviceType() === DispositivoTipoEnum.PC_WINDOWS;
  }

  get textoVinculacion(): string {
    if (this.seVincularaEsteDispositivo) {
      return 'Al guardar, esta estación quedará vinculada al equipo que estás usando.';
    }
    if (this.esEsteDispositivo) {
      return 'Esta estación ya está vinculada a este equipo.';
    }
    if (this.estacion.IdentificadorUnico) {
      return 'Esta estación está vinculada a un equipo diferente. Solo reemplázalo si deseas usarla en este equipo.';
    }
    return 'Esta estación todavía no está vinculada a ningún equipo. Puedes hacerlo ahora o más adelante.';
  }

  get textoAccionDispositivo(): string {
    if (this.esEsteDispositivo && !this.seVincularaEsteDispositivo) {
      return 'Equipo vinculado';
    }
    return this.estacion.IdentificadorUnico
      ? 'Vincular este equipo en su lugar'
      : 'Vincular este equipo';
  }

  get configuracionDescargaStockValida(): boolean {
    if (!this.licenciaAlmacenVerificada) return false;
    if (!this.almacenHabilitado) return true;
    if (this.cargandoDescargasStock) return false;
    if (!this.descargaStockHabilitada) return true;
    if (!this.catalogoAlmacenCargado) return false;
    return this.areasAlmacen.every(area =>
      this.subAreasPorArea(area.IdArea).length > 0 &&
      Number(this.descargasStockPorArea[area.IdArea]) > 0
    );
  }

  cargarEstaciones(): void {
    this.spinner.show();
    this.estacionService.getAll()
      .pipe(finalize(() => this.spinner.hide()))
      .subscribe({
        next: resp => {
          if (!resp.Success) {
            Swal.fire('Error', resp.Message || 'Error al cargar estaciones', 'error');
            return;
          }
          this.estaciones = (resp.Data ?? []).map(estacion =>
            this.normalizarEstacionSembrada(estacion)
          );
          this.filteredEstaciones.data = this.estaciones;
        },
        error: () => Swal.fire('Error', 'No se pudieron cargar las estaciones', 'error'),
      });
  }

  cargarCajas(): void {
    this.cajaService.getAllCaja(false).subscribe({
      next: resp => {
        if (!resp.Success) {
          Swal.fire('Error', resp.Message || 'No se pudieron cargar las cajas', 'error');
          return;
        }
        this.listCajas = resp.Data ?? [];
        this.cajaMap = this.listCajas.reduce((acc, caja) => {
          acc[caja.IdCaja] = caja.Descripcion;
          return acc;
        }, {} as Record<number, string>);
      },
      error: () => Swal.fire('Error', 'No se pudieron cargar las cajas', 'error'),
    });
  }

  nuevo(): void {
    if (
      this.limiteEstaciones != null &&
      this.estaciones.length >= this.limiteEstaciones
    ) {
      Swal.fire(
        'Límite de estaciones alcanzado',
        `La licencia permite ${this.limiteEstaciones} estaciones. Elimina una estación o amplía la licencia antes de continuar.`,
        'warning',
      );
      return;
    }
    this.resetForm();
    this.inicializarDescargasStock();
    this.showForm = true;
  }

  applyFilter(): void {
    const value = this.filtro.trim().toLowerCase();
    this.filteredEstaciones.data = this.estaciones.filter(estacion =>
      (estacion.Descripcion ?? '').toLowerCase().includes(value) ||
      (this.estadoDispositivo(estacion)).toLowerCase().includes(value)
    );
    this.filteredEstaciones.paginator?.firstPage();
  }

  estadoDispositivo(estacion: Estacion): string {
    if (!estacion.IdentificadorUnico) return 'Sin dispositivo';
    return this.sonIguales(
      estacion.IdentificadorUnico,
      this.deviceIdentifier.getIdentifier(),
    ) ? 'Este dispositivo' : 'Otro dispositivo';
  }

  iconoDispositivo(estacion: Estacion): string {
    if (!estacion.IdentificadorUnico) return 'devices_other';
    return this.estadoDispositivo(estacion) === 'Este dispositivo'
      ? 'check_circle'
      : 'devices';
  }

  nombreTipoDispositivo(tipo?: DispositivoTipoEnum): string {
    return this.textCatalog.get(
      this.deviceCapabilities.getDeviceTypeTextKey(
        tipo ?? DispositivoTipoEnum.DESCONOCIDO,
      ),
    );
  }

  async usarEsteDispositivo(): Promise<void> {
    if (this.comprobandoQzVinculacion) return;

    const tipoDispositivo = this.deviceCapabilities.getDeviceType();
    if (
      !this.esPreparacion && tipoDispositivo === DispositivoTipoEnum.PC_WINDOWS &&
      !await this.cumpleRequisitoQzParaWindows()
    ) {
      return;
    }

    const identificador = this.deviceIdentifier.getIdentifier()
      || this.identificadorPendiente
      || this.deviceIdentifier.generateIdentifier();

    const estacionDeEsteDispositivo = this.estaciones.find(item =>
      item.IdEstacion !== this.estacion.IdEstacion &&
      this.sonIguales(item.IdentificadorUnico, identificador)
    );
    const reemplazaOtroDispositivo = !!this.estacion.IdentificadorUnico &&
      !this.sonIguales(this.estacion.IdentificadorUnico, identificador);

    const estacionDestino = this.estacion.Descripcion || 'esta estación';
    const estacionAnterior = estacionDeEsteDispositivo?.Descripcion || 'la estación anterior';
    let mensaje = `Al guardar, este equipo quedará configurado como ${estacionDestino}.`;

    if (reemplazaOtroDispositivo && estacionDeEsteDispositivo) {
      mensaje =
        `Al guardar, este equipo sustituirá al que está vinculado a ${estacionDestino} ` +
        `y dejará de estar asignado a ${estacionAnterior}. El otro equipo cerrará su sesión ` +
        `y ${estacionAnterior} quedará disponible para vincular otro dispositivo.`;
    } else if (reemplazaOtroDispositivo) {
      mensaje =
        `Al guardar, este equipo sustituirá al que está vinculado a ${estacionDestino}. ` +
        'El otro equipo cerrará su sesión.';
    } else if (estacionDeEsteDispositivo) {
      mensaje =
        `Al guardar, este equipo dejará de estar asignado a ${estacionAnterior} ` +
        `y pasará a ${estacionDestino}. ${estacionAnterior} quedará disponible para vincular otro dispositivo.`;
    }

    const result = await Swal.fire({
      title: reemplazaOtroDispositivo || estacionDeEsteDispositivo
        ? `Usar este equipo en ${estacionDestino}`
        : `Configurar este equipo como ${estacionDestino}`,
      text: mensaje,
      icon: reemplazaOtroDispositivo || estacionDeEsteDispositivo ? 'warning' : 'question',
      showCancelButton: true,
      confirmButtonText: reemplazaOtroDispositivo || estacionDeEsteDispositivo
        ? 'Preparar cambio'
        : 'Usar este equipo',
      cancelButtonText: 'Cancelar',
      focusCancel: reemplazaOtroDispositivo,
    });

    if (result.isConfirmed) {
      this.identificadorPendiente = identificador;
      this.tipoDispositivoPendiente = tipoDispositivo;
    }
  }

  /**
   * Una web remota no puede instalar ni verificar QZ desde el backend: la
   * comprobacion debe ejecutarse en el navegador que se va a vincular. En una
   * PC Windows exigimos tanto la conexion local como el certificado autorizado
   * antes de preparar la vinculacion.
   */
  private async cumpleRequisitoQzParaWindows(): Promise<boolean> {
    this.comprobandoQzVinculacion = true;
    let estado: EstadoImpresion = {
      disponible: false,
      motivo: 'qz-no-disponible',
    };

    try {
      estado = await this.estadoImpresion.comprobar(true);
      if (estado.disponible && estado.certificadoConfigurado === true) {
        return true;
      }
    } catch {
      // La guia de configuracion tambien cubre errores de conexion inesperados.
    } finally {
      this.comprobandoQzVinculacion = false;
    }

    const certificadoPendiente = estado.disponible &&
      estado.certificadoConfigurado !== true;
    const resultado = await Swal.fire({
      icon: 'warning',
      title: this.textCatalog.get(
        certificadoPendiente
          ? 'qzCertificateRequiredForWindowsTitle'
          : 'qzRequiredForWindowsTitle',
      ),
      text: this.textCatalog.get(
        certificadoPendiente
          ? 'qzCertificateRequiredForWindowsMessage'
          : 'qzRequiredForWindowsMessage',
      ),
      showCancelButton: true,
      confirmButtonText: this.textCatalog.get('openQzSetup'),
      cancelButtonText: this.textCatalog.get('cancel'),
      focusCancel: true,
    });

    if (resultado.isConfirmed) {
      this.dialogRef.close();
      await this.router.navigate(['/qz-tray-required']);
    }

    return false;
  }

  onSubmit(): void {
    if (this.estacionForm.invalid) {
      Object.values(this.estacionForm.controls).forEach(control => {
        control.markAsTouched();
        control.markAsDirty();
      });
      return;
    }

    if (!this.configuracionDescargaStockValida) {
      Swal.fire(
        'Descarga de stock incompleta',
        'Selecciona una subárea activa para cada área de almacén.',
        'warning',
      );
      return;
    }

    this.guardando = true;
    this.spinner.show();
    const request = this.estacion.IdEstacion
      ? this.estacionService.update(this.estacion)
      : this.estacionService.create(this.estacion);

    request.subscribe({
      next: resp => this.procesarEstacionGuardada(resp),
      error: error => this.finalizarConError(
        error?.error?.Message || 'No se pudo guardar la estación.'
      ),
    });
  }

  onEdit(row: Estacion): void {
    const estacionNormalizada = this.normalizarEstacionSembrada(row);
    this.estacion = Object.assign(new Estacion(), {
      ...estacionNormalizada,
      IdEstacion: Number(estacionNormalizada.IdEstacion),
      IdCaja: Number(estacionNormalizada.IdCaja),
      Tipo: Number(estacionNormalizada.Tipo) as EstacionTipoEnum,
      IdsAreasPreparacion: (estacionNormalizada.IdsAreasPreparacion ?? []).map(Number),
      IdentificadorUnico: estacionNormalizada.IdentificadorUnico,
    });
    this.identificadorPendiente = '';
    this.tipoDispositivoPendiente = DispositivoTipoEnum.DESCONOCIDO;
    this.descargaStockHabilitada = false;
    this.showForm = true;
    if (this.almacenHabilitado) {
      this.cargarDescargasStock(Number(row.IdEstacion));
    }
  }

  onDelete(id: number): void {
    Swal.fire({
      title: '¿Eliminar estación?',
      text: 'Esta acción no se puede revertir.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
    }).then(result => {
      if (!result.isConfirmed) return;
      this.estacionService.delete(id).subscribe({
        next: resp => {
          if (!resp.Success) {
            Swal.fire('Error', resp.Message || 'No se pudo eliminar la estación.', 'error');
            return;
          }
          this.cargarEstaciones();
          Notificar.exito('Estación eliminada', '');
        },
        error: () => Swal.fire('Error', 'No se pudo eliminar la estación.', 'error'),
      });
    });
  }

  resetForm(): void {
    this.estacion = Object.assign(new Estacion(), { IdentificadorUnico: '' });
    this.identificadorPendiente = '';
    this.descargaStockHabilitada = false;
    this.descargasStockPorArea = {};
  }

  cancelar(): void {
    this.resetForm();
    this.showForm = false;
  }

  salir(): void {
    this.dialogRef.close();
  }

  private procesarEstacionGuardada(resp: ApiResponse<Estacion>): void {
    if (!resp.Success || !resp.Data) {
      this.finalizarConError(resp.Message || 'No se pudo guardar la estación.');
      return;
    }

    const guardada = resp.Data;
    if (this.almacenHabilitado) {
      const idsSubAreas = this.descargaStockHabilitada
        ? this.areasAlmacen.map(area =>
          Number(this.descargasStockPorArea[area.IdArea])
        )
        : [];
      this.estacionService.updateStockDischarges(
        Number(guardada.IdEstacion),
        idsSubAreas,
      ).subscribe({
        next: configuracion => {
          if (!configuracion.Success) {
            this.finalizarConError(
              configuracion.Message || 'No se pudo guardar la descarga de stock.'
            );
            return;
          }
          this.continuarDespuesDeConfigurarStock(guardada);
        },
        error: error => this.finalizarConError(
          error?.error?.Message ||
          'La estación se guardó, pero no se pudo configurar la descarga de stock.'
        ),
      });
      return;
    }

    this.continuarDespuesDeConfigurarStock(guardada);
  }

  private continuarDespuesDeConfigurarStock(guardada: Estacion): void {
    if (!this.identificadorPendiente) {
      this.finalizarGuardado(
        this.estacion.IdEstacion ? 'Estación actualizada' : 'Estación creada'
      );
      return;
    }

    this.estacionService.linkDevice(
      Number(guardada.IdEstacion),
      this.identificadorPendiente,
      this.tipoDispositivoPendiente,
    ).subscribe({
      next: vinculacion => {
        if (!vinculacion.Success) {
          this.finalizarConError(vinculacion.Message || 'No se pudo vincular el dispositivo.');
          return;
        }
        this.deviceIdentifier.saveIdentifier(this.identificadorPendiente);
        this.deviceIdentifier.markStationLinkConfirmed(
          this.identificadorPendiente,
        );
        this.realtime.restart();
        this.finalizarGuardado('Estación y dispositivo configurados');
      },
      error: error => this.finalizarConError(
        error?.error?.Message || 'La estación se guardó, pero no se pudo vincular el dispositivo.'
      ),
    });
  }

  private cargarLicenciaAlmacen(): void {
    this.licenciaTenantService.obtenerEstado().subscribe(estado => {
      if (estado.error) {
        this.licenciaAlmacenVerificada = false;
        this.almacenHabilitado = false;
        Swal.fire(
          'Error',
          'No se pudo verificar la licencia del restaurante.',
          'error',
        );
        return;
      }

      this.licenciaAlmacenVerificada = true;
      this.almacenHabilitado = this.licenciaTenantService.evaluar(
        estado,
        CARACTERISTICAS_LICENCIA.AlmacenGestion,
      );
      if (!this.almacenHabilitado) return;

      this.cargarCatalogoAlmacen();
      if (this.showForm && this.estacion.IdEstacion) {
        this.cargarDescargasStock(Number(this.estacion.IdEstacion));
      }
    });
  }

  private cargarCatalogoAlmacen(): void {
    this.catalogoAlmacenCargado = false;
    forkJoin({
      areas: this.areaAlmacenService.listarActivas(),
      subAreas: this.subAreaAlmacenService.listar(),
    }).subscribe({
      next: ({ areas, subAreas }) => {
        if (!areas.Success || !subAreas.Success) {
          Swal.fire(
            'Error',
            areas.Message || subAreas.Message || 'No se pudo cargar el catálogo de almacén.',
            'error',
          );
          return;
        }
        this.areasAlmacen = (areas.Data ?? []).filter(area => area.Activo);
        this.subAreasAlmacen = (subAreas.Data ?? []).filter(subArea => subArea.Activo);
        if (!this.areasAlmacen.length) {
          this.descargaStockHabilitada = false;
        }
        this.catalogoAlmacenCargado = true;
        this.inicializarDescargasStock(true);
      },
      error: () => Swal.fire(
        'Error',
        'No se pudo cargar el catálogo para configurar la descarga de stock.',
        'error',
      ),
    });
  }

  private cargarDescargasStock(idEstacion: number): void {
    this.cargandoDescargasStock = true;
    this.estacionService.getStockDischarges(idEstacion)
      .pipe(finalize(() => this.cargandoDescargasStock = false))
      .subscribe({
        next: response => {
          if (!response.Success) {
            Swal.fire(
              'Error',
              response.Message || 'No se pudo cargar la descarga de stock.',
              'error',
            );
            return;
          }
          const descargas = response.Data ?? [];
          const seleccionActual: Record<number, number | null> = {};
          descargas.forEach(descarga => {
            seleccionActual[descarga.IdAreaAlmacen] = descarga.IdSubAreaAlmacen;
          });
          this.descargaStockHabilitada = descargas.length > 0 &&
            (!this.catalogoAlmacenCargado || this.areasAlmacen.length > 0);
          this.descargasStockPorArea = seleccionActual;
          this.inicializarDescargasStock(true);
        },
        error: error => Swal.fire(
          'Error',
          error?.error?.Message || 'No se pudo cargar la descarga de stock.',
          'error',
        ),
      });
  }

  subAreasPorArea(idArea: number): SubAreaAlmacen[] {
    return this.subAreasAlmacen.filter(subArea =>
      Number(subArea.IdAreaAlmacen) === Number(idArea)
    );
  }

  private inicializarDescargasStock(conservarSeleccion = false): void {
    const seleccionActual = conservarSeleccion
      ? { ...this.descargasStockPorArea }
      : {};
    const nuevaSeleccion: Record<number, number | null> = {};
    this.areasAlmacen.forEach(area => {
      const opciones = this.subAreasPorArea(area.IdArea);
      nuevaSeleccion[area.IdArea] = seleccionActual[area.IdArea]
        ?? (opciones.length === 1 ? opciones[0].IdSubAreaAlmacen : null);
    });
    this.descargasStockPorArea = nuevaSeleccion;
  }

  private finalizarGuardado(mensaje: string): void {
    this.guardando = false;
    this.spinner.hide();
    this.showForm = false;
    this.resetForm();
    this.cargarEstaciones();
    Notificar.exito(mensaje, '');
  }

  private finalizarConError(mensaje: string): void {
    this.guardando = false;
    this.spinner.hide();
    Swal.fire('Error', mensaje, 'error');
  }

  private sonIguales(a?: string, b?: string): boolean {
    return !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
  }

  private normalizarEstacionSembrada(estacion: Estacion): Estacion {
    const identificador = (estacion.IdentificadorUnico ?? '').trim();
    const descripcion = (estacion.Descripcion ?? '').trim().toUpperCase();
    const esIdentificadorInicial =
      (/^CAJA-\d{2}$/.test(identificador.toUpperCase()) && /^CAJA(?: \d+)?$/.test(descripcion)) ||
      (/^MOZO-\d{2}$/.test(identificador.toUpperCase()) && /^MOZO(?: \d+)?$/.test(descripcion)) ||
      (identificador.toUpperCase() === 'ADMIN-01' && descripcion === 'ADMINISTRADOR');

    return Object.assign(new Estacion(), {
      ...estacion,
      IdentificadorUnico: esIdentificadorInicial ? '' : identificador,
      TipoDispositivo: esIdentificadorInicial
        ? DispositivoTipoEnum.DESCONOCIDO
        : (estacion.TipoDispositivo ?? DispositivoTipoEnum.DESCONOCIDO),
    });
  }

  private inicializarTipos(): void {
    const mozo = this.textCatalog.get('orderAttendant');
    this.tipos = [
      { value: EstacionTipoEnum.ADMINISTRADOR, label: 'Administrador' },
      { value: EstacionTipoEnum.MOZO, label: mozo },
      { value: EstacionTipoEnum.CAJA, label: 'Caja' },
    ];
    this.tipoMap = {
      [EstacionTipoEnum.ADMINISTRADOR]: 'Administrador',
      [EstacionTipoEnum.MOZO]: mozo,
      [EstacionTipoEnum.CAJA]: 'Caja',
      [EstacionTipoEnum.COCINA]: 'Preparación',
    };
  }
}
