import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Cat } from '../../cats/entities/cat.entity';
import { AdoptionRequestStatus, ProtectionsWillingness } from '../enums';

@Entity('adoption_requests')
export class AdoptionRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'reference_number', unique: true })
  referenceNumber: string;

  @Index()
  @Column({ name: 'cat_id', type: 'uuid' })
  catId: string;

  @ManyToOne(() => Cat, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'cat_id' })
  cat: Cat;

  @Column({ name: 'first_name' })
  firstName: string;

  @Column({ name: 'last_name', type: 'varchar', nullable: true })
  lastName: string | null;

  @Column()
  email: string;

  @Column()
  phone: string;

  @Column({ name: 'postal_code' })
  postalCode: string;

  @Column()
  town: string;

  @Column({ type: 'text', nullable: true })
  message: string | null;

  @Column({ name: 'has_other_animals', type: 'boolean' })
  hasOtherAnimals: boolean;

  @Column({ name: 'other_animals_details', type: 'text', nullable: true })
  otherAnimalsDetails: string | null;

  @Column({ name: 'has_children', type: 'boolean' })
  hasChildren: boolean;

  @Column({ name: 'children_details', type: 'text', nullable: true })
  childrenDetails: string | null;

  @Column({ name: 'has_allergies', type: 'boolean' })
  hasAllergies: boolean;

  @Column({ name: 'family_agrees', type: 'boolean' })
  familyAgrees: boolean;

  @Column({ name: 'has_cat_experience', type: 'boolean' })
  hasCatExperience: boolean;

  @Column({ name: 'has_window_protections', type: 'boolean' })
  hasWindowProtections: boolean;

  @Column({
    name: 'willing_to_install_protections',
    type: 'enum',
    enum: ProtectionsWillingness,
    nullable: true,
  })
  willingToInstallProtections: ProtectionsWillingness | null;

  @Index()
  @Column({
    type: 'enum',
    enum: AdoptionRequestStatus,
    default: AdoptionRequestStatus.PENDING,
  })
  status: AdoptionRequestStatus;

  @Column({ name: 'internal_notes', type: 'text', nullable: true })
  internalNotes: string | null;

  @Column({ name: 'privacy_accepted_at', type: 'timestamptz' })
  privacyAcceptedAt: Date;

  @Index()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
