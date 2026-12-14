
import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { UserStatus } from '../../tools/enums/enums';
import { Governorate } from '../../governorates/entity/governorates.entity';
import { UserSocialLink } from '../../user-social-links/entity/user-social-links.entity';
import { UserLanguage } from '../../user-languages/entity/user-languages.entity';
import { UserWarning } from '../../user-warnings/entity/user-warnings.entity';
import { UserBadge } from '../../user-badges/entity/user-badges.entity';
import { UserSkill } from '../../user-skills/entity/user-skills.entity';
import { SkillRequest } from '../../skill-requests/entity/skill-requests.entity';
import { ConnectRequest } from '../../connect-requests/entity/connect-requests.entity';
import { Review } from '../../reviews/entity/reviews.entity';
import { Dispute } from '../../disputes/entity/disputes.entity';
import { DisputeSubmission } from '../../disputes/entity/dispute-submission.entity';
import { DisputeEvidence } from '../../disputes/entity/dispute-evidence.entity';
import { BalanceTransaction } from '../../balance-transactions/entities/balance-transaction.entity';
import { BalanceHold } from '../../balance-holds/entities/balance-hold.entity';
import { Payment } from '../../payments/entities/payment.entity';
@Entity({ name: 'Users' })
@Check('CHK_Users_UserStatus', '`UserStatus` IN (1, 2, 3)')
export class User {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @Column({ name: 'PhoneNumber', type: 'varchar', length: 20, unique: true })
  phoneNumber: string;

  @Column({ name: 'PasswordHash', type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({ name: 'FullName', type: 'varchar', length: 100 })
  fullName: string;

  @Column({ name: 'ProfileImage', type: 'varchar', length: 500, nullable: true })
  profileImage: string | null;

  @Column({ name: 'Bio', type: 'varchar', length: 1000, nullable: true })
  bio: string | null;

  @Column({ name: 'Address', type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @Column({
    name: 'UserStatus',
    type: 'tinyint',
    unsigned: true,
    default: UserStatus.Active,
  })
  userStatus: UserStatus;

  @Column({ name: 'DeletedAt', type: 'datetime', precision: 3, nullable: true })
  deletedAt: Date | null;

  @Column({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;

  @Column({ name: 'UpdatedAt', type: 'datetime', precision: 3, nullable: true })
  updatedAt: Date | null;

  @Column({ name: 'IsAdmin', type: 'boolean', default: false })
  isAdmin: boolean;

  @ManyToOne(() => Governorate, (governorate) => governorate.users, {nullable: false})
  @JoinColumn({ name: 'GovernorateId' })
  governorate: Governorate;

  @OneToMany(() => UserSocialLink, (userSocialLink) => userSocialLink.user)
  userSocialLinks: UserSocialLink[];

  @OneToMany(() => UserLanguage, (userLanguage) => userLanguage.user)
  userLanguages: UserLanguage[];

  @OneToMany(() => UserWarning, (userWarning) => userWarning.user)
  receivedWarnings: UserWarning[];

  @OneToMany(() => UserWarning, (userWarning) => userWarning.admin)
  issuedWarnings: UserWarning[];

  @OneToMany(() => UserBadge, (userBadge) => userBadge.user)
  userBadges: UserBadge[];

  @OneToMany(() => UserBadge, (userBadge) => userBadge.awardedBy)
  awardedBadges: UserBadge[];

  @OneToMany(() => UserBadge, (userBadge) => userBadge.revokedBy)
  revokedBadges: UserBadge[];

  @OneToMany(() => UserSkill, (userSkill) => userSkill.user)
  userSkills: UserSkill[];

  @OneToMany(() => SkillRequest, (skillRequest) => skillRequest.user)
  skillRequests: SkillRequest[];

  @OneToMany(() => SkillRequest, (skillRequest) => skillRequest.reviewedByAdmin)
  reviewedSkillRequests: SkillRequest[];

  @OneToMany(() => ConnectRequest,(connectRequest) => connectRequest.learner)
  learnerConnectRequests: ConnectRequest[];

  @OneToMany(() => ConnectRequest,(connectRequest) => connectRequest.teacher,)
  teacherConnectRequests: ConnectRequest[];

  @OneToMany(() => Review, (review) => review.reviewer)
  reviews: Review[];

  @OneToMany(() => Review, (review) => review.reviewed)
  receivedReviews: Review[];

  @OneToMany(() => Dispute, (dispute) => dispute.resolvedByAdmin)
  resolvedDisputes: Dispute[];

  @OneToMany(() => Dispute, (dispute) => dispute.openedByUser)
  openedDisputes: Dispute[];

  @OneToMany(() => DisputeSubmission,(submission) => submission.submittedByUser)
  disputeSubmissions: DisputeSubmission[];

  @OneToMany(
    () => DisputeEvidence,
    (evidence) => evidence.submittedByUser,
  )
  disputeEvidences: DisputeEvidence[];

  @OneToMany(
    () => BalanceTransaction,
    (transaction) => transaction.user,
  )
  balanceTransactions: BalanceTransaction[];

  @OneToMany(() => BalanceHold, (balanceHold) => balanceHold.user)
  balanceHolds: BalanceHold[];

  @OneToMany(() => Payment, (payment) => payment.user)
  payments: Payment[];

  @OneToMany(() => Payment, (payment) => payment.addedByUser)
  paymentsAdded: Payment[];
}
