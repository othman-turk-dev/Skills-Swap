import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Governorate } from './entity/governorates.entity';

@Injectable()
export class GovernoratesService {
    constructor(
        @InjectRepository(Governorate)
        private readonly governorateRepository: Repository<Governorate>,
    ) { }

    async getAllGovernorates() {
        return this.governorateRepository.find({
            select: {
                id: true,
                name: true,
            },
            order: {
                name: 'ASC',
            },
        });
    }
}