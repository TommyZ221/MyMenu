import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;
  let service: { register: jest.Mock; login: jest.Mock };

  beforeEach(async () => {
    service = {
      register: jest.fn().mockResolvedValue({ accessToken: 'tok', user: { id: 'u1', username: 'alice' } }),
      login: jest.fn().mockResolvedValue({ accessToken: 'tok', user: { id: 'u1', username: 'alice' } }),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    }).compile();
    controller = module.get<AuthController>(AuthController);
  });

  it('register delegates to service', async () => {
    const result = await controller.register({ username: 'alice', password: 'password123' });
    expect(result.accessToken).toBe('tok');
    expect(service.register).toHaveBeenCalledWith({ username: 'alice', password: 'password123' });
  });

  it('login delegates to service', async () => {
    const result = await controller.login({ username: 'alice', password: 'password123' });
    expect(result.accessToken).toBe('tok');
    expect(service.login).toHaveBeenCalledWith({ username: 'alice', password: 'password123' });
  });

  it('me returns the current user from the request', () => {
    const user = { id: 'u1', username: 'alice' };
    const result = controller.me(user);
    expect(result).toEqual({ user });
  });
});
