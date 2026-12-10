import { QzTrayV224Service } from './qz-tray-v224.service';

describe('QzTrayV224Service - conexión compartida', () => {
  let service: QzTrayV224Service;
  let qzOriginal: any;
  let qzMock: any;
  let activo: boolean;

  beforeEach(() => {
    qzOriginal = (window as any).qz;
    activo = false;
    qzMock = {
      websocket: {
        isActive: jasmine.createSpy('isActive').and.callFake(() => activo),
        connect: jasmine.createSpy('connect').and.resolveTo(),
      },
      security: {
        setCertificatePromise: jasmine.createSpy('setCertificatePromise'),
        setSignatureAlgorithm: jasmine.createSpy('setSignatureAlgorithm'),
        setSignaturePromise: jasmine.createSpy('setSignaturePromise'),
      },
    };
    (window as any).qz = qzMock;
    service = Object.create(QzTrayV224Service.prototype) as QzTrayV224Service;
    (service as any).impresorasInstaladas = new Map();
    spyOn<any>(service, 'loadDigitalCertificateKey').and.resolveTo('certificado');
    spyOn<any>(service, 'loadPrivateKey').and.resolveTo('clave');
  });

  afterEach(() => {
    (window as any).qz = qzOriginal;
  });

  it('hace esperar a las operaciones concurrentes hasta que se completa una única conexión', async () => {
    let terminar!: () => void;
    const pendiente = new Promise<void>(resolve => terminar = resolve);
    qzMock.websocket.connect.and.returnValue(pendiente);
    let segundaFinalizada = false;

    const primera = service.connect();
    const segunda = service.connect().then(() => segundaFinalizada = true);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(qzMock.websocket.connect).toHaveBeenCalledTimes(1);
    expect(segundaFinalizada).toBeFalse();

    // Algunas implementaciones pueden indicar una conexión activa antes de
    // terminar su preparación: la tercera llamada también debe esperar.
    activo = true;
    let terceraFinalizada = false;
    const tercera = service.connect().then(() => terceraFinalizada = true);
    await Promise.resolve();
    expect(terceraFinalizada).toBeFalse();
    terminar();
    await Promise.all([primera, segunda, tercera]);

    expect(segundaFinalizada).toBeTrue();
    expect(terceraFinalizada).toBeTrue();
    expect(qzMock.websocket.connect).toHaveBeenCalledTimes(1);
    expect((service as any).loadDigitalCertificateKey).toHaveBeenCalledTimes(1);
    expect((service as any).loadPrivateKey).toHaveBeenCalledTimes(1);
  });

  it('comparte el fallo y permite iniciar un nuevo intento después', async () => {
    let rechazar!: (error: Error) => void;
    const pendiente = new Promise<void>((_, reject) => rechazar = reject);
    const error = new Error('QZ no disponible');
    qzMock.websocket.connect.and.returnValues(pendiente, Promise.resolve());
    spyOn(console, 'error');

    const resultados = Promise.allSettled([service.connect(), service.connect()]);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(qzMock.websocket.connect).toHaveBeenCalledTimes(1);
    rechazar(error);
    const [primero, segundo] = await resultados;

    expect(primero.status).toBe('rejected');
    expect(segundo.status).toBe('rejected');
    if (primero.status === 'rejected' && segundo.status === 'rejected') {
      expect(primero.reason).toBe(error);
      expect(segundo.reason).toBe(error);
    }
    await service.connect();
    expect(qzMock.websocket.connect).toHaveBeenCalledTimes(2);
  });

  it('reutiliza una conexión activa y vuelve a conectar si esta se cierra', async () => {
    activo = true;
    await service.connect();
    expect(qzMock.websocket.connect).not.toHaveBeenCalled();
    expect((service as any).loadDigitalCertificateKey).not.toHaveBeenCalled();

    activo = false;
    await service.connect();
    expect(qzMock.websocket.connect).toHaveBeenCalledTimes(1);
  });

  it('permite reintentar si falla la preparación del certificado', async () => {
    const certificado = (service as any).loadDigitalCertificateKey as jasmine.Spy;
    certificado.and.returnValues(Promise.reject(new Error('Sin certificado')), Promise.resolve('certificado'));
    spyOn(console, 'error');

    await expectAsync(service.connect()).toBeRejected();
    expect(qzMock.websocket.connect).not.toHaveBeenCalled();
    await service.connect();
    expect(qzMock.websocket.connect).toHaveBeenCalledTimes(1);
  });
});

describe('QzTrayV224Service - cola persistente del backend', () => {
  it('usa la impresora predeterminada como respaldo y no duplica el reintento en el navegador', async () => {
    const service = Object.create(QzTrayV224Service.prototype) as QzTrayV224Service;
    const printPdf = spyOn(service, 'printPDF').and.resolveTo(true);

    const resultado = await service.printPDFDesdeColaServidor(
      'JVBERi0xLjQ=',
      'COCINA',
    );

    expect(resultado).toBeTrue();
    expect(printPdf).toHaveBeenCalledOnceWith(
      'JVBERi0xLjQ=',
      'COCINA',
      true,
      false,
      false,
      undefined,
      false,
    );
  });

  it('no usa la impresora predeterminada en una prueba remota', async () => {
    const service = Object.create(QzTrayV224Service.prototype) as QzTrayV224Service;
    const printPdf = spyOn(service, 'printPDF').and.resolveTo(true);

    const resultado = await service.printPDFDesdeColaServidor(
      'JVBERi0xLjQ=',
      'COCINA',
      false,
    );

    expect(resultado).toBeTrue();
    expect(printPdf).toHaveBeenCalledOnceWith(
      'JVBERi0xLjQ=',
      'COCINA',
      false,
      false,
      false,
      undefined,
      false,
    );
  });
});

describe('QzTrayV224Service - impresora de comprobantes', () => {
  it('no envía el comprobante a la predeterminada si falta la impresora configurada', async () => {
    const anterior = (window as any).qz;
    const predeterminada = jasmine.createSpy('getDefault').and.resolveTo('OTRA IMPRESORA');
    (window as any).qz = {
      printers: { find: () => Promise.resolve(['OTRA IMPRESORA']), getDefault: predeterminada },
      configs: { create: (nombre: string) => nombre },
      print: () => Promise.reject(new Error('Printer not found')),
    };
    try {
      const service = Object.create(QzTrayV224Service.prototype) as QzTrayV224Service;
      (service as any).impresorasInstaladas = new Map();
      spyOn(service, 'connect').and.resolveTo();
      spyOn(service, 'disconnect').and.resolveTo();
      const encolar = spyOn<any>(service, 'encolar');
      spyOn(console, 'error');

      const impreso = await service.printPDF('JVBERi0xLjQ=', 'CAJA 1', false);

      expect(impreso).toBeFalse();
      expect(predeterminada).not.toHaveBeenCalled();
      expect(encolar).toHaveBeenCalledWith('JVBERi0xLjQ=', 'CAJA 1', false, undefined);
    } finally {
      (window as any).qz = anterior;
    }
  });

  it('conserva el destino estricto al reintentar un comprobante', async () => {
    const service = Object.create(QzTrayV224Service.prototype) as QzTrayV224Service;
    (service as any).pendientes = [{
      documento: 'JVBERi0xLjQ=', impresora: 'CAJA 1',
      permitirImpresoraPredeterminadaComoRespaldo: false,
    }];
    const imprimir = spyOn(service, 'printPDF').and.resolveTo(false);
    spyOn(service, 'disconnect').and.resolveTo();
    spyOn<any>(service, 'programarReintento');

    await (service as any).vaciarCola();

    expect(imprimir).toHaveBeenCalledWith('JVBERi0xLjQ=', 'CAJA 1', false, false, false, undefined);
  });
});
