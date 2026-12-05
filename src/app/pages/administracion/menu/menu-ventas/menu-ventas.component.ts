import { Component, OnInit } from '@angular/core';
import { DialogTurnoComponent } from 'src/app/components/dialog-turno/dialog-turno.component';
import { DialogCerrarTurnoComponent } from 'src/app/components/dialog-cerrar-turno/dialog-cerrar-turno.component';
import { DialogVentasgeneralesComponent } from 'src/app/components/dialog-ventasgenerales/dialog-ventasgenerales.component';
import { MatDialog } from '@angular/material/dialog';
import { NgxSpinnerService } from 'ngx-spinner';
import { Router } from '@angular/router';
import { LoginService } from 'src/app/services/auth/login.service';
import { DataService } from 'src/app/services/data.service';
import { TurnoService } from 'src/app/services/turno.service';
import { DialogReportecontableComponent } from 'src/app/components/dialog-reportecontable/dialog-reportecontable.component';
import { ClienteMantenimientoComponent } from 'src/app/components/mantenimiento/cliente-mantenimiento/cliente-mantenimiento.component';
import { EmpleadoMantenimientoComponent } from 'src/app/components/mantenimiento/empleado-mantenimiento/empleado-mantenimiento.component';
import { UsuariosMantenimientoComponent } from 'src/app/components/mantenimiento/usuarios-mantenimiento/usuarios-mantenimiento.component';
import { BancoMantenimientoComponent } from 'src/app/components/mantenimiento/banco-mantenimiento/banco-mantenimiento.component';
import { EspaciosMantenimientoComponent } from 'src/app/components/mantenimiento/espacios-mantenimiento/espacios-mantenimiento.component';
import { AmbienteMantenimientoComponent } from 'src/app/components/mantenimiento/ambiente-mantenimiento/ambiente-mantenimiento.component';
import { ProductoMantenimientoComponent } from 'src/app/components/mantenimiento/producto-mantenimiento/producto-mantenimiento.component';
import { ProductoComboMantenimientoComponent } from 'src/app/components/mantenimiento/producto-combo-mantenimiento/producto-combo-mantenimiento.component';
import { FamiliaMantenimientoComponent } from 'src/app/components/mantenimiento/familia-mantenimiento/familia-mantenimiento.component';
import { SubFamiliaMantenimientoComponent } from 'src/app/components/mantenimiento/subfamilia-mantenimiento/subfamilia-mantenimiento.component';
import { ColorMantenimientoComponent } from 'src/app/components/mantenimiento/color-mantenimiento/color-mantenimiento.component';
import { GrupoMantenimientoComponent } from 'src/app/components/mantenimiento/grupo-mantenimiento/grupo-mantenimiento.component';
import { CajaMantenimientoComponent } from 'src/app/components/mantenimiento/caja-mantenimiento/caja-mantenimiento.component';
import { EstacionMantenimientoComponent } from 'src/app/components/mantenimiento/estacion-mantenimiento/estacion-mantenimiento.component';
import { ObservacionMantenimientoComponent } from 'src/app/components/mantenimiento/observacion-mantenimiento/observacion-mantenimiento.component';
import { ConfiguracionInicialComponent } from 'src/app/components/configuracion-inicial/configuracion-inicial/configuracion-inicial.component';
import { ConfigurarOrdenadorComponent } from 'src/app/components/configuracion-inicial/configurar-ordenador/configurar-ordenador.component';
import { AreaImpresionMantenimientoComponent } from 'src/app/components/mantenimiento/area-impresion-mantenimiento/area-impresion-mantenimiento.component';
import { DescuentoMantenimientoComponent } from 'src/app/components/mantenimiento/descuento-mantenimiento/descuento-mantenimiento.component';
import { TarjetaMantenimientoComponent } from 'src/app/components/mantenimiento/tarjeta-mantenimiento/tarjeta-mantenimiento.component';
import { SocioNegocioMantenimientoComponent } from 'src/app/components/mantenimiento/socio-negocio-mantenimiento/socio-negocio-mantenimiento.component';
import { PromocionMantenimientoComponent } from 'src/app/components/mantenimiento/promocion-mantenimiento/promocion-mantenimiento.component';
import {
  EstadoLicenciaTenant,
  LicenciaTenantService,
} from 'src/app/services/licencia-tenant.service';
import {
  CARACTERISTICAS_LICENCIA as C,
  ExigenciaLicencia,
} from 'src/app/constants/caracteristicas-licencia';
import { ControlHorarioMantenimientoComponent } from 'src/app/components/mantenimiento/control-horario-mantenimiento/control-horario-mantenimiento.component';
import { ReporteVentasAnaliticoComponent } from 'src/app/components/mantenimiento/reporte-ventas-analitico/reporte-ventas-analitico.component';
import { TipoReporteVentas } from 'src/app/models/reportes-ventas.models';
import { ReservasMantenimientoComponent } from 'src/app/components/mantenimiento/reservas-mantenimiento/reservas-mantenimiento.component';
import { ReportesTermicosAdministracionComponent } from 'src/app/components/mantenimiento/reportes-termicos-administracion/reportes-termicos-administracion.component';
import { TipoReporteTermicoAdministracion } from 'src/app/models/reportes-termicos-administracion.models';
import { MonitorComandasComponent } from 'src/app/components/mantenimiento/monitor-comandas/monitor-comandas.component';
import {
  SeguimientoAdministracionComponent,
  VistaSeguimientoAdministracion,
} from 'src/app/components/mantenimiento/seguimiento-administracion/seguimiento-administracion.component';
import { SunatConfigurationComponent } from 'src/app/components/mantenimiento/sunat-configuration/sunat-configuration.component';
import { AeatConfigurationComponent } from 'src/app/components/mantenimiento/aeat-configuration/aeat-configuration.component';
import { CpeEnvioMonitorComponent } from 'src/app/components/mantenimiento/cpe-envio-monitor/cpe-envio-monitor.component';
import { AeatEnvioMonitorComponent } from 'src/app/components/mantenimiento/aeat-envio-monitor/aeat-envio-monitor.component';
import { PagoCuentaOnlineConfigurationComponent } from 'src/app/components/mantenimiento/pago-cuenta-online-configuration/pago-cuenta-online-configuration.component';
import { WhatsappMetaConfigurationComponent } from 'src/app/components/mantenimiento/whatsapp-meta-configuration/whatsapp-meta-configuration.component';
import { LibroReclamacionesMantenimientoComponent } from 'src/app/components/mantenimiento/libro-reclamaciones-mantenimiento/libro-reclamaciones-mantenimiento.component';
import { ConfiguracionService } from 'src/app/services/configuracion.service';
import { UsuarioService } from 'src/app/services/usuario.service';

@Component({
  selector: 'app-menu-ventas',
  templateUrl: './menu-ventas.component.html'
})
export class MenuVentasComponent implements OnInit {
  readonly gruposReportes = [
    {
      clave: 'turno',
      titulo: 'Reportes de turno',
      descripcion: 'El mismo formato de Caja, preparado para ticket térmico.',
    },
    {
      clave: 'analisis',
      titulo: 'Análisis y gestión',
      descripcion: 'Indicadores y consultas para analizar la operación.',
    },
  ];

  /**
   * Hasta que `/licencia/me` responde no se muestra ninguna opción sujeta a
   * licencia: es preferible que aparezcan un instante después a que parpadeen y
   * desaparezcan, o a ofrecer algo que la API rechazará.
   */
  private estadoLicencia: EstadoLicenciaTenant = {
    licencia: null,
    sinSuscripcion: false,
    error: true,
    habilitadas: new Set<string>(),
  };
  private paisISO2 = '';
  private anfitrionasHabilitadas = false;
  private esUsuarioSoporteLaComanda = false;

  private get esComercio(): boolean {
    return this.estadoLicencia.licencia?.PlanCodigo === 'COMERCIO';
  }

  /**
   * Ajustes comunes de los mantenimientos que caben en un diálogo acotado.
   *
   * Lo importante es fijar altura además de anchura: sin ella el diálogo crece
   * con el contenido, la página saca scroll y el paginador se queda fuera de la
   * vista. Cada llamada pone luego su propio ancho y alto.
   */
  private readonly configuracionMaestroCompacto = {
    disableClose: true,
    hasBackdrop: true,
    maxWidth: 'calc(100vw - 32px)',
    maxHeight: 'calc(100vh - 32px)',
    panelClass: 'dialog-window--compact',
  };

  ventasMenu = [
    {
      title: 'Maestros', titleKey: 'menuMasters',
      children: [
        { title: 'Configuración de Ambientes', route: '/ventas/configuracion-ambientes', icon: 'meeting_room',     label: 'Ambientes',    titleKey: 'zonesConfig',        labelKey: 'zones',              feature: C.VentasMesa      },
        { title: 'Configuración de Espacios',  route: '/ventas/configuracion-espacios',  icon: 'table_restaurant', label: 'Espacios',     titleKey: 'spacesConfig',       labelKey: 'spaces',             feature: C.VentasMesa      },
        { title: 'Familia de Productos',        route: '/ventas/familia-productos',        icon: 'category',         label: 'Familias',     titleKey: 'productFamilies',    labelKey: 'families',           anyFeature: [C.OperacionCaja, C.VentasDirecta] },
        { title: 'Sub Familia de Productos',    route: '/ventas/subfamilia-productos',     icon: 'account_tree',     label: 'Sub familias', titleKey: 'productSubfamilies', labelKey: 'subfamiliesShort',   anyFeature: [C.OperacionCaja, C.VentasDirecta] },
        { title: 'Grupos de Productos',         route: '/ventas/grupos',                   icon: 'inventory_2',      label: 'Grupos',       titleKey: 'productGroups',      labelKey: 'groups',             anyFeature: [C.OperacionCaja, C.VentasDirecta] },
        { title: 'Colores',                     route: '/ventas/colores',                  icon: 'palette',          label: 'Colores',      titleKey: 'colors',             labelKey: 'colors',             anyFeature: [C.OperacionCaja, C.VentasDirecta] },
        { title: 'Áreas de impresión',          route: '/ventas/area-impresion',           icon: 'print',            label: 'Áreas de impresión', titleKey: 'printAreas',      labelKey: 'printAreas',         feature: C.OperacionCaja, ocultarEnComercio: true },
        { title: 'Productos',                   route: '/ventas/productos',                icon: 'sell',             label: 'Productos',    titleKey: 'products',           labelKey: 'products',           anyFeature: [C.OperacionCaja, C.VentasDirecta] },
        { title: 'Socios de Negocio',           route: '/ventas/socios-negocio',           icon: 'handshake',        label: 'Socios',       titleKey: 'businessPartners',   labelKey: 'partners',           feature: C.OperacionCaja, ocultarEnComercio: true },
        { title: 'Configuración de menús',      route: '/ventas/configuracion-combos',     icon: 'tune',             label: 'Menús',        titleKey: 'combosConfig',       labelKey: 'combos',             feature: C.ProductosMenus  },
        { title: 'Observaciones',               route: '/ventas/observaciones',            icon: 'sticky_note_2',    label: 'Observac.',    titleKey: 'observations',       labelKey: 'observations',       feature: C.OperacionCaja, ocultarEnComercio: true },
        { title: 'Empleados',                   route: '/ventas/empleados',                icon: 'badge',            label: 'Empleados',    titleKey: 'employees',          labelKey: 'employees'          },
        { title: 'Usuarios',                    route: '/ventas/usuarios',                 icon: 'manage_accounts',  label: 'Usuarios',     titleKey: 'users',              labelKey: 'users' },
        { title: 'Bancos',                      route: '/ventas/bancos',                  icon: 'account_balance',  label: 'Bancos',       titleKey: 'banks',              labelKey: 'banks',              feature: C.OperacionComprobantes },
        { title: 'Caja',                        route: '/ventas/caja',                     icon: 'point_of_sale',    label: 'Caja',         titleKey: 'register',           labelKey: 'register',           feature: C.OperacionCaja   },
        { title: 'Estacion',                    route: '/ventas/estacion',                 icon: 'computer',         label: 'Estación',     titleKey: 'station',            labelKey: 'station',            feature: C.OperacionCaja, ocultarEnComercio: true },
        { title: 'Descuentos',                  route: '/ventas/descuentos',               icon: 'local_offer',      label: 'Descuentos',   titleKey: 'discounts',          labelKey: 'discounts',          feature: C.VentasDescuentos },
        { title: 'Tarjetas',                    route: '/ventas/tarjetas',                 icon: 'credit_card',      label: 'Tarjetas',     titleKey: 'cards',              labelKey: 'cards',              anyFeature: [C.OperacionCaja, C.VentasDirecta] },
        { title: 'Promociones',                 route: '/ventas/promociones',              icon: 'campaign',         label: 'Promociones',  titleKey: 'promotions',         labelKey: 'promotions',         feature: C.VentasPromociones },
        { title: 'Clientes',                    route: '/ventas/clientes',                 icon: 'people',           label: 'Clientes',     titleKey: 'customers',          labelKey: 'customers',          anyFeature: [C.OperacionCaja, C.VentasDirecta] },
      ]
    },
    {
      title: 'Operaciones', titleKey: 'menuOperations',
      children: [
        { title: 'Abrir Turno',      route: '/ventas/abrir-turno',        icon: 'lock_open',    label: 'Abrir turno',  titleKey: 'openShift',  labelKey: 'openShift',  feature: C.OperacionCaja },
        { title: 'Cerrar Turno',     route: '/ventas/cerrar-turno',       icon: 'lock',         label: 'Cerrar turno', titleKey: 'closeShift', labelKey: 'closeShift', feature: C.OperacionCaja },
        { title: 'Listado de Ventas',route: '/ventas/cerrar-turno',       icon: 'receipt_long', label: 'Ventas',       titleKey: 'salesList',  labelKey: 'sales',      feature: C.OperacionReportes },
        { title: 'Reservas online', route: '/ventas/reservas', icon: 'event_available', label: 'Reservas', feature: C.VentasReservasOnline },
        { title: 'Libro de Reclamaciones', route: '/ventas/libro-reclamaciones', icon: 'fact_check', label: 'Libro reclam.', feature: C.VentasPagoCuentaOnline }
      ]
    },
    {
      title: 'Reportes', titleKey: 'menuReports',
      children: [
        { title: 'Ventas por Producto', route: '/ventas/ventas-por-producto', icon: 'inventory_2', label: 'Ventas por producto', reporteTermico: 'ventas-producto', feature: C.OperacionReportes, grupoReporte: 'turno' },
        { title: 'Resumen de Ventas', route: '/ventas/resumen-ventas', icon: 'summarize', label: 'Resumen de ventas', reporteTermico: 'resumen-ventas', feature: C.OperacionReportes, grupoReporte: 'turno' },
        { title: 'Resumen de Documentos', route: '/ventas/resumen-documentos', icon: 'receipt_long', label: 'Resumen de documentos', reporteTermico: 'resumen-documentos', feature: C.OperacionReportes, grupoReporte: 'turno' },
        // MonitorComandasController apila las dos características, así que la
        // opción solo aparece cuando la licencia cubre ambas.
        { title: 'Resumen y control de comandas', route: '/ventas/reportes/seguimiento-comandas', icon: 'fact_check', label: 'Control de comandas', seguimientoAdministracion: 'comandas', feature: [C.OperacionReportes, C.ReportesSeguimientoComandas], grupoReporte: 'analisis' },
        { title: 'Trazabilidad de comandas', route: '/ventas/reportes/monitor-comandas', icon: 'account_tree', label: 'Monitor comandas', monitorComandas: true, feature: [C.ReportesAnaliticos, C.ReportesSeguimientoComandas], grupoReporte: 'analisis' },
        { title: 'Comisiones y rendimiento de anfitrionas', route: '/ventas/reportes/anfitrionas', icon: 'workspace_premium', label: 'Anfitrionas', seguimientoAdministracion: 'anfitrionas', requiereAnfitrionas: true, feature: [C.OperacionReportes, C.ReportesComisionAnfitrionas], grupoReporte: 'analisis' },
        { title: 'Contable',           route: '/ventas/contable',           icon: 'calculate',  label: 'Contable',     titleKey: 'accounting',     labelKey: 'accounting', feature: C.OperacionReportes, grupoReporte: 'analisis' },
        { title: 'Productividad por empleado', route: '/ventas/reportes/productividad-empleados', icon: 'groups', label: 'Productividad', reporte: 'productividad-empleados', feature: C.ReportesAnaliticos, grupoReporte: 'analisis' },
        { title: 'Espacios y servicio', route: '/ventas/reportes/mesas-servicio', icon: 'table_restaurant', label: 'Espacios y servicio', reporte: 'mesas-servicio', feature: C.ReportesAnaliticos, grupoReporte: 'analisis' },
        { title: 'Productos sin rotación', route: '/ventas/reportes/productos-sin-rotacion', icon: 'inventory', label: 'Sin rotación', reporte: 'productos-sin-rotacion', feature: C.ReportesAnaliticos, grupoReporte: 'analisis' },
        { title: 'Efectividad de descuentos', route: '/ventas/reportes/efectividad-descuentos', icon: 'percent', label: 'Descuentos', reporte: 'efectividad-descuentos', feature: C.ReportesAnaliticos, grupoReporte: 'analisis' },
        { title: 'Clientes y recurrencia', route: '/ventas/reportes/clientes-recurrencia', icon: 'loyalty', label: 'Recurrencia', reporte: 'clientes-recurrencia', feature: C.ReportesAnaliticos, grupoReporte: 'analisis' },
        { title: 'Incidencias operativas', route: '/ventas/reportes/incidencias-operativas', icon: 'report_problem', label: 'Incidencias', reporte: 'incidencias-operativas', feature: C.ReportesAnaliticos, grupoReporte: 'analisis' },
        { title: 'Calidad documental', route: '/ventas/reportes/calidad-documental', icon: 'verified', label: 'Calidad docs.', reporte: 'calidad-documental', feature: C.ReportesAnaliticos, grupoReporte: 'analisis' },
        { title: 'Control Horario',    route: '/ventas/control-horario',    icon: 'schedule',   label: 'Control horario', titleKey: 'timeTracking', labelKey: 'timeTracking', feature: C.PersonalControlHorario, grupoReporte: 'analisis' },
        { title: 'Incidencias de jornada', route: '/ventas/reportes/incidencias-jornada', icon: 'more_time', label: 'Incid. jornada', reporte: 'incidencias-jornada', feature: C.PersonalControlHorario, grupoReporte: 'analisis' }
      ]
    },
    {
      title: 'Configuracion', titleKey: 'menuConfiguration',
      children: [
        { title: 'Configuración Inicial',      route: '/ventas/config-inicial',  icon: 'settings',  label: 'Config. inicial', titleKey: 'initialSetup',          labelKey: 'initialSetupShort' },
        { title: 'Configurar esta estación',   route: '/ventas/config-estacion', icon: 'computer',  label: 'Esta estación',   titleKey: 'configureThisStation',  labelKey: 'thisStation', feature: C.OperacionCaja, ocultarEnComercio: true },
        { title: 'Facturación electrónica SUNAT', route: '/ventas/configuracion-sunat', icon: 'verified_user', label: 'Facturación electrónica', feature: C.FiscalIntegracion, soloPeru: true, soloSoporteLaComanda: true },
        { title: 'Sistema fiscal AEAT', route: '/ventas/configuracion-aeat', icon: 'account_balance', label: 'Sistema fiscal AEAT', feature: C.FiscalIntegracion, soloEspana: true, soloSoporteLaComanda: true },
        { title: 'Monitor de envíos SUNAT', route: '/ventas/monitor-envios-sunat', icon: 'outbox', label: 'Monitor SUNAT', monitorEnviosSunat: true, feature: C.FiscalIntegracion, soloPeru: true, soloSoporteLaComanda: true },
        { title: 'Monitor de registros AEAT', route: '/ventas/monitor-envios-aeat', icon: 'fact_check', label: 'Monitor AEAT', monitorEnviosAeat: true, feature: C.FiscalIntegracion, soloEspana: true, soloSoporteLaComanda: true },
        { title: 'Cobro móvil de la cuenta', route: '/ventas/configuracion-pago-cuenta-online', icon: 'payments', label: 'Cobro móvil', feature: C.VentasPagoCuentaOnline, soloPagoMovil: true, soloSoporteLaComanda: true },
        { title: 'Configuración WhatsApp Meta', route: '/ventas/configuracion-whatsapp-meta', icon: 'chat', label: 'WhatsApp Meta', soloSoporteLaComanda: true }
      ]
    }
  ];

  constructor(public dialog: MatDialog,
    private spinnerService: NgxSpinnerService,
    private router: Router,
    private loginService: LoginService,
    private TurnoService: TurnoService,
    private dataService: DataService,
    private licenciaTenantService: LicenciaTenantService,
    private configuracionService: ConfiguracionService,
    private usuarioService: UsuarioService,
  ) { }

  itemsVisibles(section: any): any[] {
    return section.children.filter((item: any) =>
      this.cubiertoPorLicencia(item.feature) &&
      (!item.anyFeature || item.anyFeature.some((feature: ExigenciaLicencia) =>
        this.cubiertoPorLicencia(feature))) &&
      (!item.soloPeru || this.paisISO2 === 'PE') &&
      (!item.soloEspana || this.paisISO2 === 'ES') &&
      (!item.soloSoporteLaComanda || this.esUsuarioSoporteLaComanda) &&
      (!item.requiereAnfitrionas || this.anfitrionasHabilitadas) &&
      (!item.ocultarEnComercio || !this.esComercio) &&
      (!item.soloPagoMovil || ['ES', 'PE'].includes(this.paisISO2)));
  }

  get seccionesVisibles(): any[] {
    return this.ventasMenu.filter(section => this.itemsVisibles(section).length > 0);
  }

  /** Una opción sin `feature` no está sujeta a licencia. */
  private cubiertoPorLicencia(feature?: ExigenciaLicencia): boolean {
    return (
      !feature ||
      this.licenciaTenantService.evaluar(this.estadoLicencia, feature)
    );
  }

  reportesVisibles(section: any, grupo: string): any[] {
    return this.itemsVisibles(section).filter(
      (item: any) => item.grupoReporte === grupo,
    );
  }

  openDialog(item: any): void {
    if (item.monitorEnviosSunat) {
      this.OpenCpeEnvioMonitorComponent();
      return;
    }
    if (item.monitorEnviosAeat) {
      this.OpenAeatEnvioMonitorComponent();
      return;
    }
    if (item.monitorComandas) {
      this.OpenMonitorComandasComponent();
      return;
    }
    if (item.seguimientoAdministracion) {
      this.OpenSeguimientoAdministracionComponent(
        item.seguimientoAdministracion as VistaSeguimientoAdministracion,
      );
      return;
    }
    if (item.reporteTermico) {
      this.OpenReporteTermicoAdministracion(
        item.reporteTermico as TipoReporteTermicoAdministracion,
      );
      return;
    }
    if (item.reporte) {
      this.OpenReporteVentasAnalitico(item.reporte as TipoReporteVentas);
      return;
    }
    if (item.title === 'Colores') 
      {
        this.OpenColorMantenimientoComponent();
      } 
    if (item.title === 'Clientes') 
      {
        this.OpenClienteMantenimientoComponent();
      } 
    if (item.title === 'Empleados') 
      {
        this.OpenEmpleadoMantenimientoComponent();
      } 
    if (item.title === 'Grupos de Productos') 
      {
        this.OpenGrupoMantenimientoComponent();
      } 
    if (item.title === 'Usuarios') 
      {
        this.OpenUsuarioMantenimientoComponent();
      }
    if (item.title === 'Bancos')
      {
        this.OpenBancoMantenimientoComponent();
      }
    if (item.route === '/ventas/area-impresion')
      {
        this.OpenAreasImpresionMantenimientoComponent();
      } 
    if (item.title === 'Productos') 
      {
        this.OpenProductoMantenimientoComponent();
      } 
    if (item.route === '/ventas/configuracion-combos')
      {
        this.OpenProductoComboMantenimientoComponent();
      }
    if (item.title === 'Socios de Negocio')
      {
        this.OpenSocioNegocioMantenimientoComponent();
      }
    if (item.title === 'Configuración de Espacios') 
      {
        this.OpenEspacioMantenimientoComponent();
      }
    if (item.title === 'Familia de Productos') 
      {
        this.OpenFamiliaMantenimientoComponent();
      }
    if (item.title === 'Sub Familia de Productos') 
      {
        this.OpenSubFamiliaMantenimientoComponent();
      }
    if (item.title === 'Configuración de Ambientes') 
      {
        this.OpenAmbienteMantenimientoComponent();
      } 
    if (item.title === 'Caja') 
    {
      this.OpenCajaMantenimientoComponent();
    }
    if (item.title === 'Estacion') 
    {
      this.OpenEstacionesMantenimientoComponent();
    }
    if (item.title === 'Observaciones') 
    {
      this.OpenObservacionesMantenimientoComponent();
    }
    if (item.title === 'Abrir Turno')
    {
      this.OpenDialogTurno();
    }
    if (item.title === 'Cerrar Turno')
    {
      this.OpenDialogCerrarTurno();
    }
    if (item.title === 'Listado de Ventas') 
    {
      this.OpenDialogVentasGeneralesTurno();
    }
    if (item.title === 'Reservas online')
    {
      this.OpenReservasMantenimientoComponent();
    }
    if (item.title === 'Libro de Reclamaciones')
    {
      this.OpenLibroReclamacionesMantenimientoComponent();
    }
    if (item.title === 'Contable') 
    {
      this.OpenDialogReportecontableComponent();
    }

    if (item.title === 'Configuración Inicial') 
    {
      this.OpenConfiguracionInicialComponent();
    }

    if (item.title === 'Configurar esta estación')
    {
      this.OpenConfigurarEstaEstacionComponent();
    }
    if (item.title === 'Facturación electrónica SUNAT')
    {
      this.OpenSunatConfigurationComponent();
    }
    if (item.title === 'Sistema fiscal AEAT')
    {
      this.OpenAeatConfigurationComponent();
    }
    if (item.title === 'Cobro móvil de la cuenta')
    {
      this.OpenPagoCuentaOnlineConfigurationComponent();
    }
    if (item.title === 'Configuración WhatsApp Meta')
    {
      this.OpenWhatsappMetaConfigurationComponent();
    }
    if (item.title === 'Descuentos')
    {
      this.OpenDescuentoMantenimientoComponent();
    }
    if (item.title === 'Tarjetas')
    {
      this.OpenTarjetaMantenimientoComponent();
    }
    if (item.title === 'Promociones')
    {
      this.OpenPromocionMantenimientoComponent();
    }
    if (item.title === 'Control Horario')
    {
      this.OpenControlHorarioMantenimientoComponent();
    }
  }

  OpenReporteVentasAnalitico(tipo: TipoReporteVentas): void {
    this.dialog.open(ReporteVentasAnaliticoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: 'calc(100vw - 32px)',
      height: 'calc(100vh - 32px)',
      maxWidth: '1480px',
      maxHeight: '920px',
      panelClass: 'dialog-window--workspace',
      data: { tipo }
    });
  }

  OpenMonitorComandasComponent(): void {
    this.dialog.open(MonitorComandasComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: 'calc(100vw - 24px)',
      height: 'calc(100vh - 24px)',
      maxWidth: '1760px',
      maxHeight: '980px',
      panelClass: 'dialog-window--workspace',
    });
  }

  OpenSeguimientoAdministracionComponent(
    vista: VistaSeguimientoAdministracion,
  ): void {
    this.dialog.open(SeguimientoAdministracionComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: 'calc(100vw - 24px)',
      height: 'calc(100vh - 24px)',
      maxWidth: '1760px',
      maxHeight: '980px',
      panelClass: 'dialog-window--workspace',
      data: { vista },
    });
  }

  OpenReporteTermicoAdministracion(
    tipo: TipoReporteTermicoAdministracion,
  ): void {
    this.dialog.open(ReportesTermicosAdministracionComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: 'min(900px, calc(100vw - 32px))',
      height: 'auto',
      maxWidth: '1380px',
      maxHeight: 'min(920px, calc(100vh - 32px))',
      panelClass: 'dialog-window--workspace',
      data: { tipo },
    });
  }

  OpenReservasMantenimientoComponent(): void {
    this.dialog.open(ReservasMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: 'calc(100vw - 32px)',
      height: 'calc(100vh - 32px)',
      maxWidth: '1380px',
      maxHeight: '920px',
      panelClass: 'dialog-window--workspace'
    });
  }

  OpenControlHorarioMantenimientoComponent(): void {
    this.dialog.open(ControlHorarioMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: 'calc(100vw - 32px)',
      height: 'calc(100vh - 32px)',
      maxWidth: '1320px',
      maxHeight: '900px',
      panelClass: 'dialog-window--workspace',
    });
  }

  OpenPromocionMantenimientoComponent(): void {
    this.dialog.open(PromocionMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: 'calc(100vw - 32px)',
      height: 'calc(100vh - 32px)',
      maxWidth: '1180px',
      maxHeight: '860px',
      panelClass: 'dialog-window--workspace'
    });
  }
  OpenCajaMantenimientoComponent() {
     const dialog = this.dialog.open(CajaMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
    });
  }

  OpenEstacionesMantenimientoComponent() {
    const dialog = this.dialog.open(EstacionMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
    });
  }

  OpenAreasImpresionMantenimientoComponent() {
     const dialog = this.dialog.open(AreaImpresionMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
      // Sin alto fijo: el diálogo se ajusta al contenido (el surface ya limita
      // la altura al viewport) para evitar el scroll vertical innecesario.
    });
  }

  OpenObservacionesMantenimientoComponent() {
     const dialog = this.dialog.open(ObservacionMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
    });
  }

  OpenDialogVentasGeneralesTurno(): void {

    const dialog = this.dialog.open(DialogVentasgeneralesComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: 'calc(100vw - 32px)',
      height: 'calc(100vh - 32px)',
      maxWidth: '1400px',
      maxHeight: '900px',
      panelClass: 'dialog-window--workspace'
    });
  }

  OpenDialogReportecontableComponent(): void {
  
    const dialog = this.dialog.open(DialogReportecontableComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '600px', 
      // height: '410px', 
    });
  }

  OpenClienteMantenimientoComponent(): void {
  
    const dialog = this.dialog.open(ClienteMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
      maxWidth: 'calc(100vw - 32px)',
      panelClass: 'dialog-window--maintenance-table',
    });
  }

  OpenGrupoMantenimientoComponent(): void {
  
    const dialog = this.dialog.open(GrupoMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px', 
      // height: '700px', 
    });
  }

  OpenProductoMantenimientoComponent(): void {
  
    const dialog = this.dialog.open(ProductoMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '1100px',
      maxWidth: '96vw',
    });
  }

  OpenProductoComboMantenimientoComponent(): void {
    this.dialog.open(ProductoComboMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: 'calc(100vw - 32px)',
      height: 'calc(100vh - 32px)',
      maxWidth: '1180px',
      maxHeight: '860px',
      panelClass: 'dialog-window--workspace'
    });
  }

  OpenSocioNegocioMantenimientoComponent(): void {
    this.dialog.open(SocioNegocioMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: 'calc(100vw - 32px)',
      height: 'calc(100vh - 32px)',
      maxWidth: '1100px',
      maxHeight: '820px',
    });
  }

  OpenEmpleadoMantenimientoComponent(): void {
  
    const dialog = this.dialog.open(EmpleadoMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
      maxWidth: 'calc(100vw - 32px)',
    });
  }

  OpenUsuarioMantenimientoComponent(): void {
  
    const dialog = this.dialog.open(UsuariosMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
      maxWidth: 'calc(100vw - 32px)',
      panelClass: 'dialog-window--maintenance-table',
    });
  }

  OpenBancoMantenimientoComponent(): void {
    this.dialog.open(BancoMantenimientoComponent, {
      ...this.configuracionMaestroCompacto,
      width: '860px',
      height: '600px',
      panelClass: 'dialog-window--maintenance-table',
    });
  }

  OpenLibroReclamacionesMantenimientoComponent(codigo?: string): void {
    this.dialog.open(LibroReclamacionesMantenimientoComponent, {
      ...this.configuracionMaestroCompacto,
      width: '1120px',
      height: '720px',
      panelClass: 'dialog-window--maintenance-table',
      data: codigo ? { codigo } : undefined,
    });
  }

  OpenColorMantenimientoComponent(): void {
  
    const dialog = this.dialog.open(ColorMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
    });
  }


  OpenEspacioMantenimientoComponent(): void {
  
    const dialog = this.dialog.open(EspaciosMantenimientoComponent, {
      ...this.configuracionMaestroCompacto,
      width: '900px',
      height: '720px',
    });
  }

  OpenAmbienteMantenimientoComponent(): void {
  
    const dialog = this.dialog.open(AmbienteMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
    });
  }

  OpenFamiliaMantenimientoComponent(): void {

    // Sin altura fija el diálogo crecía con el listado y sacaba scroll a la
    // página. Acotarlo deja que la tabla ocupe el hueco y el paginador quede
    // siempre visible al pie, como en el resto de maestros.
    const dialog = this.dialog.open(FamiliaMantenimientoComponent, {
      ...this.configuracionMaestroCompacto,
      width: '760px',
      height: '560px',
    });
  }

  OpenSubFamiliaMantenimientoComponent(): void {

    const dialog = this.dialog.open(SubFamiliaMantenimientoComponent, {
      ...this.configuracionMaestroCompacto,
      width: '860px',
      height: '620px',
    });
  }

  OpenDialogTurno(): void {

    const dialogTurno = this.dialog.open(DialogTurnoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '560px',
      maxWidth: '95vw'
      // data: { oPedidoEspacio: listData, IdEspacio: IdEspacio, Espacio: this.espacioSelected.Descripcion + ' ' + this.espacioSelected.Numero}
    });
  }

  OpenDialogCerrarTurno(): void {
    this.dialog.open(DialogCerrarTurnoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '920px',
      maxWidth: '95vw',
    });
  }

   OpenConfiguracionInicialComponent(): void {

    const dialog = this.dialog.open(ConfiguracionInicialComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '920px',
      data: { modoInicial: false },
    });
  }

  OpenDescuentoMantenimientoComponent(): void {
    this.dialog.open(DescuentoMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
      maxWidth: '96vw',
    });
  }

  OpenTarjetaMantenimientoComponent(): void {
    this.dialog.open(TarjetaMantenimientoComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
      maxWidth: '96vw',
    });
  }

  OpenConfigurarEstaEstacionComponent(): void {
    const dialog = this.dialog.open(ConfigurarOrdenadorComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '700px', 
    });
  }

  OpenSunatConfigurationComponent(): void {
    this.dialog.open(SunatConfigurationComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '900px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100vh - 32px)',
      panelClass: 'dialog-window--workspace',
    });
  }

  OpenAeatConfigurationComponent(): void {
    this.dialog.open(AeatConfigurationComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '1040px',
      height: '860px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100vh - 32px)',
      panelClass: 'dialog-window--workspace',
    });
  }

  OpenCpeEnvioMonitorComponent(): void {
    this.dialog.open(CpeEnvioMonitorComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '1280px',
      height: '852px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100vh - 32px)',
      panelClass: 'dialog-window--workspace',
    });
  }

  OpenAeatEnvioMonitorComponent(): void {
    this.dialog.open(AeatEnvioMonitorComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '1280px',
      height: '852px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100vh - 32px)',
      panelClass: 'dialog-window--workspace',
    });
  }

  OpenWhatsappMetaConfigurationComponent(): void {
    this.dialog.open(WhatsappMetaConfigurationComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '980px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100vh - 32px)',
      panelClass: 'dialog-window--workspace',
    });
  }

  OpenPagoCuentaOnlineConfigurationComponent(): void {
    this.dialog.open(PagoCuentaOnlineConfigurationComponent, {
      disableClose: true,
      hasBackdrop: true,
      width: '980px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100vh - 32px)',
      panelClass: 'dialog-window--workspace',
    });
  }

  ngOnInit(): void {
    this.usuarioService.getUsuarioActual().subscribe({
      next: response => {
        this.esUsuarioSoporteLaComanda =
          response.Data?.EsUsuarioSoporteLaComanda === true;
      },
      error: () => (this.esUsuarioSoporteLaComanda = false),
    });

    this.licenciaTenantService
      .obtenerEstado()
      .subscribe(estado => (this.estadoLicencia = estado));

    const cachedConfiguration = this.configuracionService.snapshot;
    if (cachedConfiguration) {
      this.paisISO2 = (cachedConfiguration.PaisISO2 ?? '').toUpperCase();
      this.anfitrionasHabilitadas = cachedConfiguration.Anfitrionas === true;
    }
    this.configuracionService.config$.subscribe(configuration => {
      this.paisISO2 = (configuration?.PaisISO2 ?? '').toUpperCase();
      this.anfitrionasHabilitadas = configuration?.Anfitrionas === true;
    });
  }

}
