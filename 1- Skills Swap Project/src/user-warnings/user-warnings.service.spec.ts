import { Test, TestingModule } from '@nestjs/testing';
import { UserWarningsService } from './user-warnings.service';

describe('UserWarningsService', () => {
  let service: UserWarningsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UserWarningsService],
    }).compile();

    service = module.get<UserWarningsService>(UserWarningsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
