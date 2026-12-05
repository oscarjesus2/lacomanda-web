import { fakeAsync, tick } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { EstadoAvisoSesion } from '../services/auth/aviso-sesion.service';
import { AvisoSesionComponent } from './aviso-sesion.component';

describe('AvisoSesionComponent', () => {
  it('muestra la cuenta atrás según la hora real y se detiene al ocultar el aviso', fakeAsync(() => {
    const estado = new BehaviorSubject<EstadoAvisoSesion | null>({
      expiracion: Date.now() + 61000, renovando: false, error: false,
    });
    const servicio = { estado$: estado.asObservable(), renovar: jasmine.createSpy('renovar') };
    const componente = new AvisoSesionComponent(servicio as any);
    componente.ngOnInit();
    expect(componente.tiempoRestante).toBe('01:01');
    tick(2000);
    expect(componente.tiempoRestante).toBe('00:59');
    tick(59000);
    expect(componente.segundos).toBe(0);
    estado.next(null);
    componente.ngOnDestroy();
  }));
});
