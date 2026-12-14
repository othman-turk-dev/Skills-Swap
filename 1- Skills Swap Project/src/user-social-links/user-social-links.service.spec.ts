import { Test, TestingModule } from '@nestjs/testing';
import { UserSocialLinksService } from './user-social-links.service';

describe('UserSocialLinksService', () => {
  let service: UserSocialLinksService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UserSocialLinksService],
    }).compile();

    service = module.get<UserSocialLinksService>(UserSocialLinksService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
