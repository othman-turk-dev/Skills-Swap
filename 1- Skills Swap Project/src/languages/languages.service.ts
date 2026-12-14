import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Language } from './entity/languages.entity';

@Injectable()
export class LanguagesService {
    constructor(
        @InjectRepository(Language)
        private readonly languageRepository: Repository<Language>,
    ) { }

    async getLanguages() {
        return this.languageRepository.find({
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