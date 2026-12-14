jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  Injectable: () => (target: Function) => target,
  NotFoundException: class NotFoundException extends Error {},
}));
jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));

import { DataSource, Repository } from 'typeorm';
import { Skill } from '../skills/entitiy/skills.entity';
import { ExperienceLevel, SkillType } from '../tools/enums/enums';
import { User } from '../users/entity/users.entity';
import { CreateUserSkillDto } from './dto/create-user-skill.dto';
import { UserSkill } from './entity/user-skills.entity';
import { UserSkillsService } from './user-skills.service';

describe('UserSkillsService', () => {
  const user = { id: 21 };
  const skill = { id: 5, name: 'Example', isActive: true };
  const savedUserSkill = {
    id: 31,
    user,
    skill,
    skillType: SkillType.SEEK,
    hourlyRate: null,
    experienceLevel: ExperienceLevel.Advanced,
    description: null,
  };
  const userRepository = { findOne: jest.fn() };
  const skillRepository = { findOneBy: jest.fn() };
  const userSkillRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    count: jest.fn(),
    create: jest.fn((value) => value),
    save: jest.fn(),
    remove: jest.fn(),
  };
  const repositories = new Map<Function, object>([
    [User, userRepository],
    [Skill, skillRepository],
    [UserSkill, userSkillRepository],
  ]);
  const manager = {
    getRepository: jest.fn((entity: Function) => repositories.get(entity)),
  };
  const dataSource = {
    transaction: jest.fn(
      async (
        callback: (transactionManager: {
          getRepository: (entity: Function) => object | undefined;
        }) => Promise<unknown>,
      ) => callback(manager),
    ),
  };
  let service: UserSkillsService;

  beforeEach(() => {
    jest.clearAllMocks();
    userRepository.findOne.mockResolvedValue(user);
    skillRepository.findOneBy.mockResolvedValue(skill);
    userSkillRepository.findOne.mockResolvedValue(null);
    userSkillRepository.count.mockResolvedValue(2);
    userSkillRepository.save.mockResolvedValue(savedUserSkill);
    userSkillRepository.remove.mockResolvedValue(undefined);
    service = new UserSkillsService(
      userSkillRepository as unknown as Repository<UserSkill>,
      dataSource as unknown as DataSource,
    );
  });

  it('creates a skill relation for the authenticated user and preserves its selected level', async () => {
    userSkillRepository.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(savedUserSkill);

    const dto: CreateUserSkillDto = {
      skillId: 5,
      type: SkillType.SEEK,
      experienceLevel: ExperienceLevel.Advanced,
      hourlyRate: null,
    };

    await service.createMySkill(21, dto);

    expect(userRepository.findOne).toHaveBeenCalledWith({
      where: { id: 21 },
      lock: { mode: 'pessimistic_write' },
    });
    expect(userSkillRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        user,
        skill,
        skillType: SkillType.SEEK,
        hourlyRate: null,
        experienceLevel: ExperienceLevel.Advanced,
      }),
    );
    expect(userSkillRepository.findOne).toHaveBeenLastCalledWith({
      where: { id: 31, user: { id: 21 } },
      relations: { skill: true },
    });
  });

  it('does not add the same skill and type twice', async () => {
    userSkillRepository.findOne.mockResolvedValue(savedUserSkill);

    await expect(
      service.createMySkill(21, {
        skillId: 5,
        type: SkillType.SEEK,
        experienceLevel: ExperienceLevel.Advanced,
      }),
    ).rejects.toThrow('You already have this skill with the same type');

    expect(userSkillRepository.save).not.toHaveBeenCalled();
  });

  it('requires an hourly rate for OFFER skills', async () => {
    await expect(
      service.createMySkill(21, {
        skillId: 5,
        type: SkillType.OFFER,
        experienceLevel: ExperienceLevel.Advanced,
      }),
    ).rejects.toThrow('Hourly rate is required for OFFER skills');
    expect(userSkillRepository.save).not.toHaveBeenCalled();
  });

  it('stores the hourly rate for OFFER skills', async () => {
    userSkillRepository.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...savedUserSkill, hourlyRate: '25.00' });

    await service.createMySkill(21, {
      skillId: 5,
      type: SkillType.OFFER,
      experienceLevel: ExperienceLevel.Advanced,
      hourlyRate: 25,
    });

    expect(userSkillRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ hourlyRate: '25.00' }),
    );
  });

  it('rejects a rate for SEEK skills', async () => {
    await expect(
      service.createMySkill(21, {
        skillId: 5,
        type: SkillType.SEEK,
        experienceLevel: ExperienceLevel.Advanced,
        hourlyRate: 25,
      }),
    ).rejects.toThrow('Hourly rate must be null for SEEK skills');
    expect(userSkillRepository.save).not.toHaveBeenCalled();
  });

  it('only reads skills belonging to the authenticated user', async () => {
    userSkillRepository.find.mockResolvedValue([savedUserSkill]);

    await expect(service.getMySkills(21)).resolves.toEqual([
      expect.objectContaining({ hourlyRate: null }),
    ]);

    expect(userSkillRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user: { id: 21 } },
        relations: { skill: true },
      }),
    );
  });

  it('does not update a skill record owned by a different user', async () => {
    userSkillRepository.findOne.mockResolvedValue(null);

    await expect(
      service.updateMySkill(21, 31, {
        experienceLevel: ExperienceLevel.Expert,
      }),
    ).rejects.toThrow('User skill not found');
    expect(userSkillRepository.findOne).toHaveBeenCalledWith({
      where: { id: 31, user: { id: 21 } },
      relations: { skill: true },
    });
    expect(userSkillRepository.save).not.toHaveBeenCalled();
  });

  it('does not convert the last SEEK skill into OFFER', async () => {
    userSkillRepository.findOne.mockResolvedValue(savedUserSkill);
    userSkillRepository.count.mockResolvedValue(1);

    await expect(
      service.updateMySkill(21, 31, { type: SkillType.OFFER }),
    ).rejects.toThrow('You must have at least one SEEK skill');
    expect(userSkillRepository.save).not.toHaveBeenCalled();
  });

  it('requires a rate when converting SEEK to OFFER', async () => {
    userSkillRepository.findOne.mockResolvedValue(savedUserSkill);

    await expect(
      service.updateMySkill(21, 31, { type: SkillType.OFFER }),
    ).rejects.toThrow('Hourly rate is required for OFFER skills');
    expect(userSkillRepository.save).not.toHaveBeenCalled();
  });

  it('clears the hourly rate when converting OFFER to SEEK', async () => {
    const offeredSkill = {
      ...savedUserSkill,
      skillType: SkillType.OFFER,
      hourlyRate: '25.00',
    };
    userSkillRepository.findOne.mockResolvedValueOnce(offeredSkill);

    await service.updateMySkill(21, 31, { type: SkillType.SEEK });

    expect(userSkillRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        skillType: SkillType.SEEK,
        hourlyRate: null,
      }),
    );
  });

  it('does not delete the users last SEEK skill', async () => {
    userSkillRepository.findOne.mockResolvedValue(savedUserSkill);
    userSkillRepository.count.mockResolvedValue(1);

    await expect(service.deleteMySkill(21, 31)).rejects.toThrow(
      'You must have at least one SEEK skill',
    );
    expect(userSkillRepository.remove).not.toHaveBeenCalled();
  });
});
