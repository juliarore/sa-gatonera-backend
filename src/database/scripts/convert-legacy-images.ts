import dataSource from '../data-source';
import {
  ConversionSummary,
  convertLegacyImages,
} from '../../modules/cat-images/utils/convert-legacy-images';

const toKb = (bytes: number) => (bytes / 1024).toFixed(1);

function printPlan({ pending }: ConversionSummary) {
  const missing = pending.filter(({ bytes }) => bytes === null).length;
  const total = pending.reduce((sum, { bytes }) => sum + (bytes ?? 0), 0);

  console.log(`Photos to convert (${pending.length}):`);
  pending.forEach(({ id, catSlug, file, bytes }) =>
    console.log(
      `  ${id}  ${catSlug}  ${file}  ${bytes === null ? 'MISSING' : `${toKb(bytes)} KB`}`,
    ),
  );
  console.log(`Originals: ${toKb(total)} KB in total, ${missing} missing.`);
  console.log('Nothing written. Run again with --confirm to convert them.');
}

function printResult({ converted, failed }: ConversionSummary) {
  console.log(`Converted: ${converted}`);
  console.log(`Failed: ${failed.length}`);
  failed.forEach(({ id, file, reason }) =>
    console.log(`  ${id}  ${file}  ${reason}`),
  );
}

async function run() {
  const confirm = process.argv.includes('--confirm');

  await dataSource.initialize();
  try {
    const summary = await convertLegacyImages(dataSource.manager, confirm);

    console.log(`Already converted (skipped): ${summary.alreadyConverted}`);

    if (confirm) {
      printResult(summary);
      process.exitCode = summary.failed.length > 0 ? 1 : 0;
    } else {
      printPlan(summary);
    }
  } finally {
    await dataSource.destroy();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
