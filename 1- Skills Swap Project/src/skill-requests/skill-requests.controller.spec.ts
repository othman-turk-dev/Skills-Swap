import { Test, TestingModule } from '@nestjs/testing';
import { SkillRequestsController } from './skill-requests.controller';
import { SkillRequestsService } from './skill-requests.service';

describe('SkillRequestsController', () => {
  let controller: SkillRequestsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SkillRequestsController],
      providers: [SkillRequestsService],
    }).compile();

    controller = module.get<SkillRequestsController>(SkillRequestsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
