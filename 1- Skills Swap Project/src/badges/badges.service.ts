import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Badge } from './entity/badges.entity';

@Injectable()
export class BadgesService {
    constructor(
        @InjectRepository(Badge)
        private readonly badgeRepository: Repository<Badge>,
    ) { }
    async getAllBadges() {
        const badges = await this.badgeRepository.find({
            where: {
                isActive: true,
            },
            select: {
                id: true,
                name: true,
                description: true,
                iconUrl: true,
                isActive: true,
            },
            order: {
                id: 'ASC',
            },
        });

        return {
            items: badges,
            totalCount: badges.length,
        };
    }
}
