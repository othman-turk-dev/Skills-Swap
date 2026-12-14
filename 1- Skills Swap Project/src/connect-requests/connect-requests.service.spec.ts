import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { ConnectRequestsService } from './connect-requests.service';
import { ConnectRequest } from './entity/connect-requests.entity';
import { User } from '../users/entity/users.entity';

describe('ConnectRequestsService', () => {
  let service: ConnectRequestsService;
  let userRepository: Pick<Repository<User>, 'findOne'>;
  let connectRequestRepository: Pick<Repository<ConnectRequest>, 'createQueryBuilder'>;
  let dataSource: Pick<DataSource, 'transaction'>;

  beforeEach(() => {
    userRepository = { findOne: jest.fn() };
    connectRequestRepository = { createQueryBuilder: jest.fn() };
    dataSource = { transaction: jest.fn() };
    service = new ConnectRequestsService(
      userRepository as Repository<User>,
      connectRequestRepository as Repository<ConnectRequest>,
      dataSource as unknown as DataSource,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('rejects a connect request sent to the same user', async () => {
    await expect(
      service.createConnectRequest(10, { teacherUserId: 10 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns 404 when the connect request does not exist', async () => {
    const queryBuilder = {
      innerJoin: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    };
    connectRequestRepository.createQueryBuilder =
      jest.fn().mockReturnValue(queryBuilder);

    await expect(
      service.getConnectRequestById(10, 999),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('forbids a third party from viewing request details', async () => {
    const request = {
      id: 15,
      message: null,
      status: 1,
      createdAt: new Date(),
      learner: { id: 20, fullName: 'Learner', profileImage: null },
      teacher: { id: 10, fullName: 'Teacher', profileImage: null },
      lessons: [],
    };
    const queryBuilder = {
      innerJoin: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(request),
    };
    connectRequestRepository.createQueryBuilder =
      jest.fn().mockReturnValue(queryBuilder);

    await expect(
      service.getConnectRequestById(99, 15),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
