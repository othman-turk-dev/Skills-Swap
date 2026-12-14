import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { DisputeAIPrioritizationService } from '../ai/dispute-ai-prioritization.service';
import { EvidenceFileStorageService } from '../Files/evidence-file-storage.service';
import { DisputeAIPriority, DisputeStatus } from '../tools/enums/enums';
import { Dispute } from './entity/disputes.entity';
import { DisputesService } from './disputes.service';

describe('DisputesService', () => {
  let service: DisputesService;
  let disputeRepository: {
    findOne: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let dataSource: { transaction: jest.Mock };
  let aiPrioritizationService: {
    prioritizeDisputes: jest.Mock;
  };

  beforeEach(async () => {
    disputeRepository = {
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    dataSource = {
      transaction: jest.fn(),
    };
    aiPrioritizationService = {
      prioritizeDisputes: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisputesService,
        { provide: getRepositoryToken(Dispute), useValue: disputeRepository },
        { provide: DataSource, useValue: dataSource },
        {
          provide: EvidenceFileStorageService,
          useValue: { readFile: jest.fn() },
        },
        {
          provide: DisputeAIPrioritizationService,
          useValue: aiPrioritizationService,
        },
      ],
    }).compile();

    service = module.get<DisputesService>(DisputesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it("returns only the requesting participant's submissions and evidence", async () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    disputeRepository.findOne.mockResolvedValue({
      id: 8,
      lesson: {
        id: 12,
        connectRequest: {
          teacher: { id: 3 },
          learner: { id: 5 },
        },
      },
      status: 1,
      reason: 'Lesson issue',
      openedByUser: { id: 5 },
      adminDecision: null,
      resolvedAt: null,
      createdAt,
      submissions: [
        {
          id: 20,
          submittedByUser: { id: 5 },
          description: 'My message',
          createdAt,
        },
        {
          id: 21,
          submittedByUser: { id: 3 },
          description: 'Other participant message',
          createdAt,
        },
      ],
      evidences: [
        {
          id: 30,
          submittedByUser: { id: 5 },
          fileUrl: '/my-evidence',
          fileName: 'my-file.png',
          createdAt,
        },
        {
          id: 31,
          submittedByUser: { id: 3 },
          fileUrl: '/other-evidence',
          fileName: 'other-file.png',
          createdAt,
        },
      ],
    } as Dispute);

    await expect(service.getDisputeDetails(5, 8)).resolves.toEqual(
      expect.objectContaining({
        id: 8,
        lessonId: 12,
        submissions: [{ id: 20, userId: 5, content: 'My message', createdAt }],
        evidence: [
          {
            id: 30,
            submittedByUserId: 5,
            fileUrl: '/my-evidence',
            fileName: 'my-file.png',
            createdAt,
          },
        ],
      }),
    );

    await expect(service.getDisputeDetails(3, 8)).resolves.toEqual(
      expect.objectContaining({
        submissions: [
          {
            id: 21,
            userId: 3,
            content: 'Other participant message',
            createdAt,
          },
        ],
        evidence: [
          {
            id: 31,
            submittedByUserId: 3,
            fileUrl: '/other-evidence',
            fileName: 'other-file.png',
            createdAt,
          },
        ],
      }),
    );
  });

  it('rejects users who are not participants', async () => {
    disputeRepository.findOne.mockResolvedValue({
      lesson: {
        connectRequest: {
          teacher: { id: 3 },
          learner: { id: 5 },
        },
      },
    } as Dispute);

    await expect(service.getDisputeDetails(99, 8)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('reports a missing dispute', async () => {
    disputeRepository.findOne.mockResolvedValue(null);

    await expect(service.getDisputeDetails(5, 8)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each([
    {
      label: 'the dispute description',
      changeInput: (dispute: Dispute) => {
        dispute.reason = 'Updated dispute description';
      },
    },
    {
      label: 'a new party submission',
      changeInput: (dispute: Dispute) => {
        dispute.submissions.push({
          id: 22,
          submittedByUser: { id: 3 },
          description: 'Additional teacher submission',
          createdAt: new Date('2026-01-03T00:00:00.000Z'),
        } as Dispute['submissions'][number]);
      },
    },
  ])(
    'does not save the previous AI classification if $label changes during prioritization',
    async ({ changeInput }) => {
      const initialDispute = makePrioritizationDispute();
      const currentDispute = makePrioritizationDispute();
      const lockedDispute = {
        ...makePrioritizationDispute(),
        aiPriority: DisputeAIPriority.Low,
        aiPriorityReason: 'Previously saved reason',
        aiPriorityUpdatedAt: new Date('2026-01-01T00:00:00.000Z'),
      };
      changeInput(currentDispute);

      disputeRepository.createQueryBuilder.mockReturnValue(
        createPrioritizationQueryBuilder([initialDispute]),
      );
      aiPrioritizationService.prioritizeDisputes.mockResolvedValue([
        {
          disputeId: initialDispute.id,
          priority: DisputeAIPriority.Critical,
          reason: 'AI classification for the previous dispute data',
        },
      ]);

      const manager = {
        find: jest
          .fn()
          .mockResolvedValueOnce([lockedDispute])
          .mockResolvedValueOnce([currentDispute]),
        save: jest.fn(),
      } as unknown as EntityManager;
      dataSource.transaction.mockImplementation(
        (work: (manager: EntityManager) => Promise<unknown>) => work(manager),
      );

      await expect(service.prioritizeActiveDisputes()).rejects.toBeInstanceOf(
        ConflictException,
      );

      expect(manager.save).not.toHaveBeenCalled();
      expect(lockedDispute.aiPriority).toBe(DisputeAIPriority.Low);
      expect(lockedDispute.aiPriorityReason).toBe('Previously saved reason');
    },
  );

  it('groups every submission by participant and in chronological order', async () => {
    const dispute = makePrioritizationDispute();
    dispute.submissions = [
      {
        id: 22,
        submittedByUser: { id: 3 },
        description: 'Teacher later claim',
        createdAt: new Date('2026-01-03T00:00:00.000Z'),
      },
      {
        id: 23,
        submittedByUser: { id: 5 },
        description: 'Learner later claim',
        createdAt: new Date('2026-01-04T00:00:00.000Z'),
      },
      {
        id: 20,
        submittedByUser: { id: 3 },
        description: 'Teacher first claim',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      {
        id: 21,
        submittedByUser: { id: 5 },
        description: 'Learner first claim',
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
      },
    ] as Dispute['submissions'];
    disputeRepository.createQueryBuilder.mockReturnValue(
      createPrioritizationQueryBuilder([dispute]),
    );
    aiPrioritizationService.prioritizeDisputes.mockResolvedValue([
      {
        disputeId: dispute.id,
        priority: DisputeAIPriority.High,
        reason: 'A valid reason',
      },
    ]);

    const manager = {
      find: jest
        .fn()
        .mockResolvedValueOnce([makePrioritizationDispute()])
        .mockResolvedValueOnce([dispute]),
      save: jest.fn().mockResolvedValue(undefined),
    } as unknown as EntityManager;
    dataSource.transaction.mockImplementation(
      (work: (manager: EntityManager) => Promise<unknown>) => work(manager),
    );

    await service.prioritizeActiveDisputes();

    expect(aiPrioritizationService.prioritizeDisputes).toHaveBeenCalledWith([
      expect.objectContaining({
        partyClaims: {
          teacherClaims: 'Teacher first claim\nTeacher later claim',
          learnerClaims: 'Learner first claim\nLearner later claim',
        },
      }),
    ]);
  });
});

function makePrioritizationDispute(): Dispute {
  const createdAt = new Date('2026-01-01T00:00:00.000Z');

  return {
    id: 8,
    reason: 'Lesson issue',
    status: DisputeStatus.Open,
    openedByUser: { id: 5 },
    adminDecision: null,
    aiPriority: null,
    aiPriorityReason: null,
    aiPriorityUpdatedAt: null,
    resolvedByAdmin: null,
    resolvedAt: null,
    createdAt,
    lesson: {
      connectRequest: {
        teacher: { id: 3 },
        learner: { id: 5 },
      },
    },
    submissions: [
      {
        id: 20,
        submittedByUser: { id: 5 },
        description: 'Learner claim',
        createdAt,
      },
      {
        id: 21,
        submittedByUser: { id: 3 },
        description: 'Teacher claim',
        createdAt,
      },
    ],
    evidences: [],
  } as unknown as Dispute;
}

function createPrioritizationQueryBuilder(disputes: Dispute[]) {
  const queryBuilder = {
    innerJoinAndSelect: jest.fn(),
    leftJoinAndSelect: jest.fn(),
    select: jest.fn(),
    where: jest.fn(),
    orderBy: jest.fn(),
    addOrderBy: jest.fn(),
    getMany: jest.fn().mockResolvedValue(disputes),
  };

  queryBuilder.innerJoinAndSelect.mockReturnValue(queryBuilder);
  queryBuilder.leftJoinAndSelect.mockReturnValue(queryBuilder);
  queryBuilder.select.mockReturnValue(queryBuilder);
  queryBuilder.where.mockReturnValue(queryBuilder);
  queryBuilder.orderBy.mockReturnValue(queryBuilder);
  queryBuilder.addOrderBy.mockReturnValue(queryBuilder);

  return queryBuilder;
}
