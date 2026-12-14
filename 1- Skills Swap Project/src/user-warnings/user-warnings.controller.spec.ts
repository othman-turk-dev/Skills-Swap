import { Test, TestingModule } from '@nestjs/testing';
import { UserWarningsController } from './user-warnings.controller';
import { UserWarningsService } from './user-warnings.service';

describe('UserWarningsController', () => {
  let controller: UserWarningsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserWarningsController],
      providers: [UserWarningsService],
    }).compile();

    controller = module.get<UserWarningsController>(UserWarningsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
