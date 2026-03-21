import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function POST(req: Request) {
  const { password } = await req.json()
  const appPassword = process.env.APP_PASSWORD || 'sinkem2026'

  if (password === appPassword) {
    // Create a simple session token
    const token = Buffer.from(`sinkemlab:${Date.now()}:${appPassword}`).toString('base64')

    const cookieStore = await cookies()
    cookieStore.set('sinkemlab-auth', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: '/',
    })

    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Mot de passe incorrect' }, { status: 401 })
}
