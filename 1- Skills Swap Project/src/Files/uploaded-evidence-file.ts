export interface UploadedEvidenceFile {
  readonly originalname: string;
  readonly mimetype: string;
  readonly buffer: Buffer;
}
