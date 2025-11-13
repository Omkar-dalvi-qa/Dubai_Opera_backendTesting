#!/usr/bin/env node

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

/**
 * Safe build script that ensures zero-downtime deployments
 * Copies prisma folder (including seeds & schema) into dist
 */
async function safeBuild() {
  const distPath = path.join(projectRoot, 'dist');
  const distTmpPath = path.join(projectRoot, 'dist_tmp');
  // const prismaSrcPath = path.join(projectRoot, 'prisma');
  // const prismaDistPath = path.join(distTmpPath, 'prisma');

  try {
    console.log('🚀 Building into temporary folder...');

    // Clean up any existing temp directory
    if (fs.existsSync(distTmpPath)) {
      fs.rmSync(distTmpPath, { recursive: true, force: true });
    }

    // Run TypeScript compiler into temporary directory
    execSync('tsc --outDir dist_tmp', {
      stdio: 'inherit',
      cwd: projectRoot,
    });

    // ✅ Run tsc-alias to fix @ path imports
    console.log('🔧 Rewriting path aliases using tsc-alias...');
    execSync('tsc-alias -p tsconfig.json --outDir dist_tmp', {
      stdio: 'inherit',
      cwd: projectRoot,
    });

    // // ✅ Copy prisma folder (schema, migrations, seeds, etc.)
    // if (fs.existsSync(prismaSrcPath)) {
    //   console.log('📦 Copying prisma folder...');
    //   fs.cpSync(prismaSrcPath, prismaDistPath, { recursive: true });
    // } else {
    //   console.warn('⚠️  Prisma folder not found, skipping copy');
    // }

    console.log('✅ Build successful. Replacing dist...');

    // Atomic replacement: delete old dist, rename temp to dist
    if (fs.existsSync(distPath)) {
      fs.rmSync(distPath, { recursive: true, force: true });
    }

    fs.renameSync(distTmpPath, distPath);

    console.log('🎉 Deployment-ready build generated!');
    console.log(`📁 Build output: ${distPath}`);

    // Verify the build
    const serverFile = path.join(distPath, 'server.js');
    if (!fs.existsSync(serverFile)) {
      throw new Error('Build verification failed: server.js not found');
    }

    console.log('✅ Build verification passed');
  } catch (error) {
    console.error('❌ Build failed. Keeping existing dist folder.');
    console.error('Error details:', error.message);

    // Clean up temporary directory on failure
    if (fs.existsSync(distTmpPath)) {
      fs.rmSync(distTmpPath, { recursive: true, force: true });
    }

    // Check if old dist exists
    if (fs.existsSync(distPath)) {
      console.log('📁 Old dist folder preserved for continued operation');
    } else {
      console.log('⚠️  No existing dist folder found');
    }

    process.exit(1);
  }
}

// Handle process signals for graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Build interrupted. Cleaning up...');
  const distTmpPath = path.join(projectRoot, 'dist_tmp');
  if (fs.existsSync(distTmpPath)) {
    fs.rmSync(distTmpPath, { recursive: true, force: true });
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Build terminated. Cleaning up...');
  const distTmpPath = path.join(projectRoot, 'dist_tmp');
  if (fs.existsSync(distTmpPath)) {
    fs.rmSync(distTmpPath, { recursive: true, force: true });
  }
  process.exit(0);
});

// Run the safe build
safeBuild().catch(error => {
  console.error('💥 Unexpected error during build:', error);
  process.exit(1);
});
