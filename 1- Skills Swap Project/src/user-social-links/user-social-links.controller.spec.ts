import { Test, TestingModule } from '@nestjs/testing';
import { UserSocialLinksController } from './user-social-links.controller';
import { UserSocialLinksService } from './user-social-links.service';

describe('UserSocialLinksController', () => {
  let controller: UserSocialLinksController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserSocialLinksController],
      providers: [UserSocialLinksService],
    }).compile();

    controller = module.get<UserSocialLinksController>(UserSocialLinksController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
