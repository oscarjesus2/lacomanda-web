export interface SolicitudAccesoMesa {
  IdSesion: number;
  Token: string;
  CodigoVisual: string;
  Estado: string;
  Ambiente: string;
  Espacio: string;
  Numero: number;
  ExpiraUtc: Date;
}

export interface EstadoAccesoMesa {
  IdSesion: number;
  Estado: string;
  Ambiente: string;
  Espacio: string;
  Numero: number;
  CodigoVisual: string;
  ExpiraUtc: Date;
  PuedePedir: boolean;
  PuedePagarCuentaOnline: boolean;
  IdPedido?: number;
  NroCuenta?: number;
  RequierePagoOnlineAntesDeEnviarPedido: boolean;
}

export interface CuentaMesaCliente {
  Productos: LineaCuentaMesaCliente[];
  Total: number;
  AnticiposOnline: number;
  SaldoPendiente: number;
}

export interface LineaCuentaMesaCliente {
  Item: number;
  Producto: string;
  Cantidad: number;
  Precio: number;
  Descuento: number;
  Importe: number;
  EstadoPreparacion?: string | null;
  Componentes: ComponenteCuentaMesaCliente[];
}

export interface ComponenteCuentaMesaCliente {
  Producto: string;
  Cantidad: number;
  EstadoPreparacion?: string | null;
}

export interface SolicitudMesaPendiente {
  IdSesion: number;
  IdEspacio: number;
  Ambiente: string;
  Espacio: string;
  Numero: number;
  CodigoVisual: string;
  FechaSolicitudUtc: Date;
  ExpiraUtc: Date;
}

export interface ContextoConfirmacionMesa {
  TienePedidoAbierto: boolean;
  RequiereNumeroPersonas: boolean;
}

export interface ConfirmarSolicitudMesa {
  IdCaja: number;
  IdTurno: number;
  NroPax: number;
  IdentificadorEstacion: string;
}

export interface CategoriaCartaMesaCliente {
  IdSubFamilia: number;
  Nombre: string;
  IdFamilia: number;
  Familia: string;
}

export interface OpcionMenuCartaMesaCliente {
  IdProducto: number;
  Nombre: string;
}

export interface SeccionMenuCartaMesaCliente {
  IdSeccionMenu: number;
  Descripcion: string;
  Cantidad: number;
  EsOpcional: boolean;
  Opciones: OpcionMenuCartaMesaCliente[];
}

export interface ProductoCartaMesaCliente {
  IdProducto: number;
  Nombre: string;
  DescripcionCarta: string;
  Precio: number;
  Moneda: string;
  Tipo: number;
  IdSubFamilia: number;
  Color: string;
  TieneImagen: boolean;
  CantidadComplementos: number;
  SeccionesMenu: SeccionMenuCartaMesaCliente[];
}

export interface CartaPublicaMesaCliente {
  Restaurante: string;
  Direccion: string;
  Telefono: string;
  CorreoContactoPublico?: string;
  UrlTerminosCondiciones?: string;
  UrlCambiosDevoluciones?: string;
  UrlLibroReclamaciones?: string;
  Ambiente: string;
  Espacio: string;
  Numero: number;
  AsistenteIaDisponible: boolean;
  Carta: CartaMesaCliente;
}

export interface MensajeAsistenteCartaMesaCliente {
  Rol: 'user' | 'assistant';
  Texto: string;
}

export interface ConsultarAsistenteCartaMesaCliente {
  IdProducto?: number | null;
  PedidoHabilitado: boolean;
  Pregunta: string;
  Historial: MensajeAsistenteCartaMesaCliente[];
}

export interface RespuestaAsistenteCartaMesaCliente {
  Respuesta: string;
  EsOrientacionGeneral: boolean;
  RequiereConfirmacionPersonal: boolean;
  Advertencia: string;
  IdsProductosRecomendados: number[];
}

export interface ComplementoCartaMesaCliente {
  IdProducto: number;
  Nombre: string;
  Factor: number;
  Posicion: number;
}

export interface CartaMesaCliente {
  Moneda: string;
  Categorias: CategoriaCartaMesaCliente[];
  Productos: ProductoCartaMesaCliente[];
  Complementos: ComplementoCartaMesaCliente[];
}

export interface RegistrarPedidoMesaCliente {
  Items: ItemPedidoMesaCliente[];
}

export interface ItemPedidoMesaCliente {
  IdProducto: number;
  Cantidad: number;
  Observacion?: string;
  Complementos: Array<{ IdProducto: number; Cantidad: number }>;
  OpcionesMenu: Array<{
    IdSeccionMenu: number;
    IdProducto: number;
    Cantidad: number;
    Observacion?: string;
  }>;
}

export interface PedidoMesaClienteResultado {
  IdPedido: number;
  NroCuenta: number;
  Total: number;
  RequierePagoInmediato: boolean;
}

export interface CrearCheckoutPedidoMesaCliente {
  ReturnUrl: string;
  Pedido: RegistrarPedidoMesaCliente;
}

export interface CheckoutCuentaMesa {
  IdIntento: string;
  Proveedor: string;
  Importe: number;
  Moneda: string;
  UrlPago: string;
  ExpiraUtc: Date;
}

export interface EstadoPagoCuentaMesa {
  IdIntento: string;
  Estado: string;
  Importe: number;
  Moneda: string;
  IdVenta?: number;
  PagadoUtc?: Date;
  Proveedor: string;
  IdPedido?: number;
  NroCuenta?: number;
}

export interface PagoCuentaOnlinePendiente {
  IdIntento: string;
  Proveedor: string;
  Importe: number;
  Moneda: string;
  Referencia: string;
  PagadoUtc: Date;
}

export interface ResumenPagosCuentaOnline {
  TotalPagado: number;
  Pagos: PagoCuentaOnlinePendiente[];
}
