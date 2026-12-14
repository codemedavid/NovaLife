export function getProgramCoverImage(programId?: string | null, category?: string | null): string {
  const id = (programId ?? '').toLowerCase();
  const cat = (category ?? '').toLowerCase();

  if (id.includes('sleep') || cat.includes('sleep')) {
    return '/images/editorial/prog-sleep.jpg';
  }
  if (id.includes('metabolic') || cat.includes('metabolic')) {
    return '/images/editorial/prog-metabolic.jpg';
  }
  if (id.includes('joint') || cat.includes('joint') || cat.includes('repair')) {
    return '/images/editorial/prog-joint.jpg';
  }
  if (id.includes('jetlag') || id.includes('travel') || cat.includes('travel')) {
    return '/images/editorial/prog-jetlag.jpg';
  }
  if (id.includes('foundation') || cat.includes('foundation')) {
    return '/images/editorial/prog-foundation.jpg';
  }
  return '/images/editorial/prog-executive.jpg';
}
