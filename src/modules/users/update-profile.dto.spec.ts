import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateProfileDto } from './dto/update-profile.dto';

describe('UpdateProfileDto', () => {
  async function validateDto(plain: object) {
    const dto = plainToInstance(UpdateProfileDto, plain);
    return validate(dto);
  }

  it('accepts xrplAddress null (clear)', async () => {
    const errors = await validateDto({ xrplAddress: null });
    expect(errors).toHaveLength(0);
  });

  it('accepts valid classic address', async () => {
    const errors = await validateDto({
      xrplAddress: 'rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe',
    });
    expect(errors).toHaveLength(0);
  });

  it('maps empty string xrplAddress to null and passes', async () => {
    const errors = await validateDto({ xrplAddress: '' });
    expect(errors).toHaveLength(0);
  });

  it('rejects invalid xrplAddress string', async () => {
    const errors = await validateDto({ xrplAddress: 'not-an-address' });
    expect(errors.length).toBeGreaterThan(0);
  });
});
