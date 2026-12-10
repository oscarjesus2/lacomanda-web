import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { KeycloakAuthService } from 'src/app/services/auth/keycloak-auth.service';
import { KeycloakService } from 'src/app/services/auth/keycloak.service';
import { StorageService } from 'src/app/services/storage.service';
import { EstacionService } from 'src/app/services/estacion.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { NotificationService } from 'src/app/services/notification.service';
import { Session } from 'src/app/models/session.models';
import { TenantService } from 'src/app/services/tenant.service';
import { MatDialog } from '@angular/material/dialog';
import { version } from 'src/environments/version';
import { CookieService } from 'ngx-cookie-service';
import { ConfiguracionService } from 'src/app/services/configuracion.service';
import { Configuracion } from 'src/app/models/configuracion.models';
import { ConfiguracionInicialComponent } from 'src/app/components/configuracion-inicial/configuracion-inicial/configuracion-inicial.component';
import { HeaderService } from 'src/app/services/header.service';
import { EstacionTipoEnum } from 'src/app/enums/enum';
import { UsuarioService } from 'src/app/services/usuario.service';
import { SesionUsuarioService } from 'src/app/services/sesion-usuario.service';
import { TenantTextCatalogService } from 'src/app/services/localization/tenant-text-catalog.service';
import {
  ProcessingIndicatorHandle,
  ProcessingIndicatorService,
} from 'src/app/services/processing-indicator.service';
import { Usuario } from 'src/app/models/usuario.models';
import Swal from 'sweetalert2';
import { firstValueFrom } from 'rxjs';
import { esConfiguracionPersistida } from 'src/app/components/configuracion-inicial/configuracion-persistida';
import { DeviceIdentifierService } from 'src/app/services/device-identifier.service';
import { DeviceCapabilitiesService } from 'src/app/services/device-capabilities.service';
import { EstacionSessionRealtimeService } from 'src/app/services/estacion-session-realtime.service';
import { LicenciaTenantService } from 'src/app/services/licencia-tenant.service';

interface PendingLogin {
  TenantId: string;
  Sucursal: string;
  Cultura:  string;
  ReturnUrl?: string;
}

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnInit, OnDestroy {
  appVersion  = version;
  isSubmitting = false;
  loginValid  = true;
  loginError  = '';

  /**
   * Solo se muestra el selector de sucursal cuando de verdad hace falta.
   * Mientras se decide o se redirige a Keycloak permanece oculto, para no
   * mostrar el selector por un instante (p. ej. al cerrar sesión).
   */
  showSelector = false;

  /** true si ya existe la cookie clientUUID → no se pide identificador */
  identifierExists = false;

  tenantDefault: TenantDefault[] = [];
  loginForm: FormGroup;
  CurrentIP: string;

  deferredPrompt: any;
  showInstallButton = false;
  isiOS = false;

  /** Tenant elegido, persistido mientras dura el redirect a Keycloak. */
  private static readonly PENDING_LOGIN_KEY = 'pendingLogin';
  /**
   * Sucursal recordada entre sesiones. Se guarda como cookie en el dominio
   * padre (.lacomanda.store) para que la página de Keycloak (otro subdominio)
   * también pueda leerla y mostrar la sucursal.
   */
  private static readonly SUCURSAL_COOKIE = 'lc_sucursal';
  private loginProcessing?: ProcessingIndicatorHandle;

  constructor(
    private dialog: MatDialog,
    private spinnerService: NgxSpinnerService,
    private processingIndicator: ProcessingIndicatorService,
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private keycloakAuth: KeycloakAuthService,
    private keycloak: KeycloakService,
    private storageService: StorageService,
    private estacionService: EstacionService,
    private tenantService: TenantService,
    private notificationService: NotificationService,
    private cookieService: CookieService,
    private configService: ConfiguracionService,
    private headerService: HeaderService,
    private usuarioService: UsuarioService,
    private sesionUsuario: SesionUsuarioService,
    private textCatalog: TenantTextCatalogService,
    private deviceIdentifier: DeviceIdentifierService,
    private deviceCapabilities: DeviceCapabilitiesService,
    private stationRealtime: EstacionSessionRealtimeService,
    private licenciaTenant: LicenciaTenantService,
  ) {}

  @HostListener('window:beforeinstallprompt', ['$event'])
  onbeforeinstallprompt(e: Event) {
    e.preventDefault();
    this.deferredPrompt = e;
    this.showInstallButton = true;
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  async ngOnInit(): Promise<void> {
    this.headerService.hideHeader();
    this.checkIfIos();

    const clientUUID = this.cookieService.get('clientUUID');
    if (clientUUID) {
      this.identifierExists = true;
      this.CurrentIP = clientUUID;
    }

    this.initForm();

    // 1. ¿Volvemos del redirect de Keycloak? Completar el login antes de nada.
    if (await this.tryCompleteRedirectLogin()) {
      return;
    }

    // 2. ¿Piden cambiar de sucursal? (enlace "Cambiar sucursal" del login de Keycloak)
    //    Se olvida la sucursal recordada y se muestra el selector.
    if (new URLSearchParams(window.location.search).has('cambiar')) {
      this.clearSucursal();
      this.loadTenants();
      return;
    }

    // 3. Sesión ya activa y vigente → validar también la configuración.
    //    Una sesión persistida con un token vencido no debe sacarnos del login
    //    para volver después de un 401: esa carrera dejaba el selector oculto
    //    hasta pulsar F5.
    const currentSession = this.storageService.getCurrentSession();
    if (currentSession && this.keycloakAuth.isTokenActive(currentSession.Token)) {
      this.textCatalog.setCulture(
        currentSession.Cultura ?? currentSession.CulturaTenant,
      );
      const route = this.keycloakAuth.getTargetRoute(currentSession.Token);
      this.ensureConfigThenNavigate(route);
      return;
    }

    if (currentSession) {
      this.storageService.removeCurrentSession();
    }

    // 4. ¿Hay una sucursal recordada? Primero se valida contra las sucursales
    //    publicadas para el host actual. La cookie se comparte entre subdominios
    //    y puede pertenecer a otro restaurante abierto anteriormente.
    const recordada = this.readSucursal();
    if (recordada) {
      await this.loadTenants(recordada);
      return;
    }

    // 5. Primera vez → mostrar el selector de sucursal.
    this.loadTenants();
  }

  ngOnDestroy(): void {
    this.finalizarIndicadorLogin();
  }

  // ── Form ──────────────────────────────────────────────────────────────────

  initForm(): void {
    // Las credenciales ya no se recogen aquí: solo se elige el tenant (sucursal).
    this.loginForm = this.fb.group({
      tenant: [null, Validators.required],
    });
    // Antes de tener sesión, el idioma lo define la sucursal elegida.
    this.loginForm.get('tenant')?.valueChanges.subscribe(
      (tenant: TenantDefault | null) => this.aplicarCulturaSucursal(tenant?.Cultura),
    );
  }

  /** Aplica la cultura de la sucursal; si no tiene, se mantiene la del navegador. */
  private aplicarCulturaSucursal(cultura: string | null | undefined): void {
    if (cultura?.trim()) {
      this.textCatalog.setCulture(cultura);
    }
  }

  // ── Login (redirect a Keycloak) ─────────────────────────────────────────────

  async login(): Promise<void> {
    if (this.loginForm.invalid || this.isSubmitting) return;

    const { tenant } = this.loginForm.getRawValue();
    const pending: PendingLogin = {
      TenantId: tenant.TenantId,
      Sucursal: tenant.Sucursal,
      Cultura:  tenant.Cultura,
      ReturnUrl: this.returnUrlSeguro(),
    };

    this.aplicarCulturaSucursal(pending.Cultura);
    // Recordar la sucursal para las próximas visitas (y para que Keycloak la lea).
    this.saveSucursal(pending);

    this.isSubmitting = true;
    this.loginValid   = true;
    this.spinnerService.show();
    await this.loginWithTenant(pending);
  }

  /** Persiste el tenant y redirige el navegador al login de Keycloak de ese realm. */
  private async loginWithTenant(pending: PendingLogin): Promise<void> {
    localStorage.setItem(LoginComponent.PENDING_LOGIN_KEY, JSON.stringify(pending));
    try {
      await this.keycloak.login(pending.TenantId);
    } catch {
      localStorage.removeItem(LoginComponent.PENDING_LOGIN_KEY);
      this.isSubmitting = false;
      this.spinnerService.hide();
      this.loginValid = false;
      // Si falla el redirect con la sucursal recordada, se muestra el selector.
      this.showSelector = true;
      if (!this.tenantDefault.length) this.loadTenants();
    }
  }

  // ── Sucursal recordada (cookie compartida con Keycloak) ─────────────────────

  private cookieDomain(): string | undefined {
    const host = window.location.hostname;
    return host.endsWith('lacomanda.store') ? '.lacomanda.store' : undefined;
  }

  private saveSucursal(pending: PendingLogin): void {
    this.cookieService.set(
      LoginComponent.SUCURSAL_COOKIE,
      JSON.stringify({ TenantId: pending.TenantId, Sucursal: pending.Sucursal, Cultura: pending.Cultura }),
      { expires: 365, path: '/', domain: this.cookieDomain(), sameSite: 'Lax' },
    );
  }

  private readSucursal(): PendingLogin | null {
    const raw = this.cookieService.get(LoginComponent.SUCURSAL_COOKIE);
    if (!raw) return null;
    try {
      const s = JSON.parse(raw);
      return s?.TenantId ? { TenantId: s.TenantId, Sucursal: s.Sucursal ?? '', Cultura: s.Cultura ?? '' } : null;
    } catch {
      return null;
    }
  }

  private clearSucursal(): void {
    this.cookieService.delete(LoginComponent.SUCURSAL_COOKIE, '/', this.cookieDomain());
  }

  /**
   * Si la URL actual es el callback de Keycloak y hay un login pendiente,
   * completa el intercambio de código (PKCE) y construye la sesión.
   */
  private async tryCompleteRedirectLogin(): Promise<boolean> {
    const pendingRaw = localStorage.getItem(LoginComponent.PENDING_LOGIN_KEY);
    if (!pendingRaw) return false;

    const params = window.location.search + window.location.hash;
    const hasCallback = /[?&#](code|state|session_state|error)=/.test(params);
    if (!hasCallback) {
      // Login pendiente sin callback (p. ej. el usuario volvió atrás) → limpiar.
      localStorage.removeItem(LoginComponent.PENDING_LOGIN_KEY);
      return false;
    }

    let pending: PendingLogin;
    try {
      pending = JSON.parse(pendingRaw) as PendingLogin;
    } catch {
      localStorage.removeItem(LoginComponent.PENDING_LOGIN_KEY);
      return false;
    }

    this.aplicarCulturaSucursal(pending.Cultura);
    this.spinnerService.show();
    this.iniciarIndicadorLogin();

    try {
      const tokens = await this.keycloak.completeLogin(pending.TenantId);
      localStorage.removeItem(LoginComponent.PENDING_LOGIN_KEY);

      if (!tokens) {
        this.finalizarIndicadorLogin();
        this.loadTenants();
        return false;
      }

      this.actualizarIndicadorLogin(
        this.textCatalog.get('preparingSessionTitle'),
        this.textCatalog.get('preparingSessionMessage'),
        'verified_user',
      );
      await this.completarSesion(tokens, pending);
      return true;
    } catch (error) {
      localStorage.removeItem(LoginComponent.PENDING_LOGIN_KEY);
      this.finalizarIndicadorLogin();

      // El interceptor ya eliminó la sesión operativa y está navegando a la
      // vista específica de suscripción. No reiniciar la carga de tenants:
      // hacerlo volvería a lanzar Keycloak y ocultaría el aviso al cliente.
      if (this.isSubscriptionAccessError(error)) {
        return true;
      }

      this.loginValid = false;
      this.notificationService.showError('No se pudo completar el inicio de sesión. Inténtalo de nuevo.');
      this.loadTenants();
      return false;
    }
  }

  private isSubscriptionAccessError(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse) || error.status !== 402) {
      return false;
    }

    const body = error.error as { ErrorCode?: string; errorCode?: string } | null;
    const errorCode = body?.ErrorCode || body?.errorCode || '';

    return [
      'SUBSCRIPTION_PAYMENT_REQUIRED',
      'SUBSCRIPTION_EXPIRED',
      'SUBSCRIPTION_CANCELLED',
      'SUBSCRIPTION_NOT_ACTIVE',
    ].includes(errorCode);
  }

  /**
   * Construye la sesión con los tokens de Keycloak y ejecuta la orquestación
   * post-login (roles, estación, cultura, config y navegación).
   */
  private async completarSesion(
    tokens: { token: string; refreshToken: string; idToken?: string },
    pending: PendingLogin,
  ): Promise<void> {
    const { token, refreshToken } = tokens;
    // Los mensajes previos a la sesión (p. ej. rechazos) usan el idioma de la sucursal.
    this.aplicarCulturaSucursal(pending.Cultura);
    const roles   = this.keycloakAuth.getRoles(token);
    const usuario = this.keycloakAuth.buildUsuarioFromToken(token);

    const isAdmin = roles.includes('admin');
    const isGerente = roles.includes('gerente');
    const isCaja  = roles.includes('caja');
    const isMozo  = roles.includes('mozo');
    const hasRole = isGerente || isAdmin || isCaja || isMozo;

    if (!hasRole) {
      this.finalizarIndicadorLogin();
      this.notificationService.showWarning(this.textCatalog.get('noBusinessRole'));
      void this.rechazarSesionKeycloak(tokens, pending);
      return;
    }

    if (!this.CurrentIP && !isAdmin && !isGerente && !isCaja) {
      this.finalizarIndicadorLogin();
      void Swal.fire({
        title: this.textCatalog.get('stationNotConfigured'),
        text: this.textCatalog.get('stationIdentifierMissing'),
        icon: 'warning',
        confirmButtonText: this.textCatalog.get('accept')
      }).then(() => this.rechazarSesionKeycloak(tokens, pending));
      return;
    }

    if (!this.CurrentIP) usuario.TipoCompu = EstacionTipoEnum.ADMINISTRADOR;
    const session = new Session(
      token,
      refreshToken,
      usuario,
      this.CurrentIP,
      pending.TenantId,
      pending.Sucursal,
      pending.Cultura,
    );
    this.storageService.setCurrentSession(session);
    this.actualizarIndicadorLogin(
      this.textCatalog.get('preparingSessionTitle'),
      this.textCatalog.get('preparingSessionMessage'),
      'manage_accounts',
    );
    try {
      await this.sesionUsuario.registrarAhora(!this.CurrentIP && !isAdmin && !isGerente && isCaja);
    } catch (error) {
      this.storageService.removeCurrentSession();
      if (error instanceof Error && error.message === 'PRUEBA_NO_VIGENTE_PARA_DISPOSITIVO') {
        this.finalizarIndicadorLogin();
        void Swal.fire({
          title: this.textCatalog.get('stationNotConfigured'),
          text: this.textCatalog.get('stationIdentifierMissing'),
          icon: 'warning',
          confirmButtonText: this.textCatalog.get('accept'),
        }).then(() => this.rechazarSesionKeycloak(tokens, pending));
        return;
      }
      throw error;
    }
    this.inicializarCulturaUsuario(session, usuario);

    const licencia = isAdmin || isGerente || isCaja
      ? await firstValueFrom(this.licenciaTenant.obtenerEstado())
      : null;
    if (licencia?.licencia?.Estado === 'EnPrueba') {
      const targetUrl = this.returnUrlSeguro(pending.ReturnUrl) ?? '/dashboard';
      this.ensureConfigThenNavigate(targetUrl, () => {
        void this.continuarInicioEnPrueba(session, usuario, pending, tokens, isAdmin, isGerente);
      });
      return;
    }

    this.continuarInicioHabitual(session, usuario, pending, tokens, isAdmin, isGerente);
  }

  private async continuarInicioEnPrueba(
    session: Session,
    usuario: Usuario,
    pending: PendingLogin,
    tokens: { refreshToken: string; idToken?: string },
    isAdmin: boolean,
    isGerente: boolean,
  ): Promise<void> {
    this.spinnerService.show();
    this.actualizarIndicadorLogin(
      this.textCatalog.get('detectingStationTitle'),
      this.textCatalog.get('detectingStationMessage'),
      'computer',
    );
    if (await this.intentarVincularCajaPrueba(session, usuario)) {
      await this.navegarTrasLogin('/caja');
      return;
    }

    this.continuarInicioHabitual(session, usuario, pending, tokens, isAdmin, isGerente, true);
  }

  private continuarInicioHabitual(
    session: Session,
    usuario: Usuario,
    pending: PendingLogin,
    tokens: { refreshToken: string; idToken?: string },
    isAdmin: boolean,
    isGerente: boolean,
    configuracionValidada = false,
  ): void {
    if (!this.CurrentIP && !isAdmin && !isGerente) {
      this.finalizarIndicadorLogin();
      void Swal.fire({
        title: this.textCatalog.get('stationNotConfigured'),
        text: this.textCatalog.get('stationIdentifierMissing'),
        icon: 'warning',
        confirmButtonText: this.textCatalog.get('accept'),
      }).then(() => this.rechazarSesionKeycloak(tokens, pending));
      return;
    }

    const navegarAlPanel = (): void => {
      const destino = this.returnUrlSeguro(pending.ReturnUrl) ?? '/dashboard';
      if (configuracionValidada) {
        void this.navegarTrasLogin(destino);
      } else {
        this.ensureConfigThenNavigate(destino);
      }
    };

    if (this.CurrentIP) {
      this.actualizarIndicadorLogin(
        this.textCatalog.get('detectingStationTitle'),
        this.textCatalog.get('detectingStationMessage'),
        'computer',
      );
      this.estacionService.getAll().subscribe({
        next: (estResp) => {
          const estaciones = estResp?.Data ?? [];
          const estacion = estaciones.find(e => e.IdentificadorUnico === this.CurrentIP);
          if (!estacion) {
            navegarAlPanel();
            return;
          }

          usuario.TipoCompu = estacion.Tipo;
          session.User = usuario;
          this.storageService.setCurrentSession(session);
          if (estacion.Tipo === EstacionTipoEnum.CAJA) {
            void this.navegarTrasLogin('/caja');
          } else if (estacion.Tipo === EstacionTipoEnum.MOZO) {
            void this.navegarTrasLogin('/mozo');
          } else if (estacion.Tipo === EstacionTipoEnum.COCINA) {
            void this.navegarTrasLogin('/preparacion');
          } else {
            navegarAlPanel();
          }
        },
        error: (error) => {
          this.finalizarIndicadorLogin();
          this.storageService.removeCurrentSession();
          if (error?.status === 402) return;
          this.notificationService.showError(this.textCatalog.get('couldNotLoadStations'));
          this.loadTenants();
        },
      });
    } else {
      navegarAlPanel();
    }
  }

  private async intentarVincularCajaPrueba(session: Session, usuario: Usuario): Promise<boolean> {
    const identifier = this.deviceIdentifier.getIdentifier()
      || this.deviceIdentifier.generateIdentifier();
    try {
      const response = await firstValueFrom(this.estacionService.assignTrialRegister(
        identifier,
        this.deviceCapabilities.getDeviceType(),
      ));
      if (!response?.Success || !response.Data) return false;

      this.deviceIdentifier.saveIdentifier(identifier);
      this.deviceIdentifier.markStationLinkConfirmed(identifier);
      this.CurrentIP = identifier;
      session.Ip = identifier;
      usuario.TipoCompu = EstacionTipoEnum.CAJA;
      session.User = usuario;
      this.storageService.setCurrentSession(session);
      this.stationRealtime.restart();
      return true;
    } catch (error) {
      console.warn('No se pudo comprobar la asignación automática de caja.', error);
      return false;
    }
  }

  /**
   * Un usuario autenticado en Keycloak pero no admitido en este dispositivo
   * deja abierta su sesión SSO. Sin cerrarla, el siguiente "Continuar" (o la
   * sucursal recordada) vuelve a entrar silenciosamente con ese mismo usuario
   * y el administrador nunca llega a ver el formulario de Keycloak.
   */
  private async rechazarSesionKeycloak(
    tokens: { refreshToken: string; idToken?: string },
    pending: PendingLogin,
  ): Promise<void> {
    this.finalizarIndicadorLogin();
    this.storageService.removeCurrentSession();
    try {
      await firstValueFrom(
        this.keycloakAuth.logout(tokens.refreshToken, pending.TenantId),
      );
    } catch {
      if (tokens.idToken) {
        // Respaldo: cierre por redirección; Keycloak devuelve al login.
        this.keycloak.logoutRedirect(pending.TenantId, tokens.idToken);
        return;
      }
    }
    this.loadTenants();
  }

  /**
   * El tenant aporta la cultura inicial. La preferencia persistida del usuario,
   * cuando existe, la reemplaza sin modificar el país ni sus reglas fiscales.
   */
  private inicializarCulturaUsuario(
    session: Session,
    usuario: Usuario,
  ): void {
    this.textCatalog.setCulture(session.Cultura);

    this.usuarioService.getUsuarioActual().subscribe({
      next: response => {
        const perfil = response?.Data;
        const activeSession = this.storageService.getCurrentSession();
        if (!perfil || activeSession?.Token !== session.Token) {
          return;
        }

        const token = usuario.Token;
        const tipoCompu = usuario.TipoCompu;
        Object.assign(usuario, perfil);
        usuario.Token = token;
        usuario.TipoCompu = tipoCompu;

        session.User = usuario;
        session.Cultura = perfil.Cultura || session.CulturaTenant;
        this.storageService.setCurrentSession(session);
        this.textCatalog.setCulture(session.Cultura);
      },
      error: () => {
        this.textCatalog.setCulture(session.CulturaTenant);
      },
    });
  }

  // ── Config guard ──────────────────────────────────────────────────────────

  private isConfigValid(cfg: Configuracion | null | undefined): boolean {
    if (!esConfiguracionPersistida(cfg)) return false;
    return !!cfg.RazonSocial && !!cfg.NombreComercial && !!cfg.Direccion &&
           !!cfg.Telefono && !!cfg.NumeroIdentificacion &&
           cfg.IdTipoIdentidad !== null && cfg.IdTipoIdentidad !== undefined;
  }

  private ensureConfigThenNavigate(targetUrl: string, alCompletar?: () => void): void {
    this.spinnerService.show();
    this.actualizarIndicadorLogin(
      this.textCatalog.get('loadingRestaurantTitle'),
      this.textCatalog.get('loadingRestaurantMessage'),
      'storefront',
    );
    this.configService.get().subscribe({
      next: (cfg) => {
        if (this.isConfigValid(cfg)) {
          if (alCompletar) alCompletar();
          else void this.navegarTrasLogin(targetUrl);
        } else {
          this.finalizarIndicadorLogin();
          const dialogRef = this.dialog.open(ConfiguracionInicialComponent, {
            width: '920px',
            disableClose: true,
            data: { modoInicial: true },
          });
          dialogRef.afterClosed().subscribe((result) => {
            if (result === true || result === 'saved') {
              if (alCompletar) alCompletar();
              else this.router.navigateByUrl(targetUrl);
            } else {
              this.logoutAndReturnToLogin();
            }
          });
        }
      },
      error: () => {
        this.finalizarIndicadorLogin();
        this.logoutAndReturnToLogin();
      }
    });
  }

  /** Conserva el destino del aviso sin permitir redirecciones externas. */
  private returnUrlSeguro(valor?: string | null): string | undefined {
    const candidato = valor
      ?? this.route.snapshot.queryParamMap.get('returnUrl');
    return candidato?.startsWith('/') && !candidato.startsWith('//')
      ? candidato
      : undefined;
  }

  private logoutAndReturnToLogin(): void {
    this.finalizarIndicadorLogin();
    try { this.storageService.logout?.(); } catch {}
    this.router.navigateByUrl('/iniciar-sesion');
  }

  private iniciarIndicadorLogin(): void {
    const options = {
      title: this.textCatalog.get('validatingLoginTitle'),
      message: this.textCatalog.get('validatingLoginMessage'),
      hint: this.textCatalog.get('loginProcessingHint'),
      icon: 'login',
    };

    if (this.loginProcessing) {
      this.loginProcessing.update(options);
      return;
    }

    this.loginProcessing = this.processingIndicator.begin(options);
  }

  private actualizarIndicadorLogin(
    title: string,
    message: string,
    icon: string,
  ): void {
    if (!this.loginProcessing) {
      this.loginProcessing = this.processingIndicator.begin({
        title,
        message,
        hint: this.textCatalog.get('loginProcessingHint'),
        icon,
      });
      return;
    }

    this.loginProcessing.update({ title, message, icon });
  }

  private finalizarIndicadorLogin(): void {
    this.loginProcessing?.close();
    this.loginProcessing = undefined;
    this.spinnerService.hide();
  }

  private async navegarTrasLogin(targetUrl: string): Promise<void> {
    this.actualizarIndicadorLogin(
      this.textCatalog.get('openingWorkspaceTitle'),
      this.textCatalog.get('openingWorkspaceMessage'),
      'space_dashboard',
    );

    try {
      await this.router.navigateByUrl(targetUrl);
    } finally {
      this.finalizarIndicadorLogin();
    }
  }

  // ── PWA ───────────────────────────────────────────────────────────────────

  checkIfIos(): void {
    const ua = window.navigator.userAgent.toLowerCase();
    this.isiOS = /iphone|ipad|ipod/.test(ua);
    if (this.isiOS && !window.navigator['standalone']) {
      this.showInstallButton = false;
      alert(this.textCatalog.get('iosInstallHint'));
    }
  }

  installPWA(): void {
    this.deferredPrompt.prompt();
    this.deferredPrompt.userChoice.then(() => { this.deferredPrompt = null; });
  }

  // ── Tenants ───────────────────────────────────────────────────────────────

  private async loadTenants(recordada?: PendingLogin): Promise<void> {
    // Con una sucursal recordada el selector permanece oculto únicamente
    // mientras comprobamos que realmente pertenece al dominio actual.
    this.showSelector = !recordada;
    this.spinnerService.show();
    try {
      const resp    = await this.tenantService.getTenant().toPromise();
      const tenants = resp?.Data ?? [];

      if (!resp || resp.Success === false) {
        this.showSelector = true;
        this.notificationService.showError(
          resp?.Message || this.textCatalog.get('couldNotLoadTenants')
        );
        this.loginForm?.get('tenant')?.disable();
        return;
      }
      if (tenants.length === 0) {
        this.showSelector = true;
        this.notificationService.showWarning(
          this.textCatalog.get('noTenantsAvailable')
        );
        this.loginForm?.get('tenant')?.disable();
        return;
      }

      this.tenantDefault = tenants as any;

      if (recordada) {
        const tenantValido = this.tenantDefault.find(
          tenant => tenant.TenantId?.trim().toLowerCase()
            === recordada.TenantId.trim().toLowerCase(),
        );

        if (tenantValido) {
          const pending = this.toPendingLogin(tenantValido);
          this.aplicarCulturaSucursal(pending.Cultura);
          this.saveSucursal(pending);
          await this.loginWithTenant(pending);
          return;
        }

        // La cookie corresponde a otro host/restaurante. Se descarta para no
        // iniciar OAuth contra un realm ajeno al dominio que abrió el usuario.
        this.clearSucursal();

        // Si el dominio solo publica una sucursal, corregimos la selección y
        // continuamos sin obligar al usuario a confirmar un dato inequívoco.
        if (this.tenantDefault.length === 1) {
          const pending = this.toPendingLogin(this.tenantDefault[0]);
          this.aplicarCulturaSucursal(pending.Cultura);
          this.saveSucursal(pending);
          await this.loginWithTenant(pending);
          return;
        }

        this.showSelector = true;
      }

      if (this.tenantDefault.length === 1) {
        this.loginForm?.controls['tenant']?.setValue(this.tenantDefault[0]);
      }
    } catch {
      this.showSelector = true;
      this.notificationService.showError(
        this.textCatalog.get('couldNotLoadTenantsRetry')
      );
      this.loginForm?.get('tenant')?.disable();
    } finally {
      this.spinnerService.hide();
    }
  }

  private toPendingLogin(tenant: TenantDefault): PendingLogin {
    return {
      TenantId: tenant.TenantId,
      Sucursal: tenant.Sucursal,
      Cultura: tenant.Cultura,
      ReturnUrl: this.returnUrlSeguro(),
    };
  }
}

interface TenantDefault {
  TenantId:  string;
  Sucursal:  string;
  Cultura: string;
  ZonaHorariaId: string;
}
