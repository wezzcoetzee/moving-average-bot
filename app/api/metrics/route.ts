import { NextResponse } from 'next/server';
import { metricsRegistry } from '../../../lib/metrics';

export const dynamic = 'force-dynamic';

export async function GET() {
    const metrics = await metricsRegistry.metrics();

    return new NextResponse(metrics, {
        status: 200,
        headers: {
            'Content-Type': metricsRegistry.contentType,
        },
    });
}