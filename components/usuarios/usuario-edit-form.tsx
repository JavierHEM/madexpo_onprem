'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { updateUsuarioAdmin } from '@/lib/actions/usuarios'
import { PERMISSION_GROUPS } from '@/lib/permissions'

type RolOpt = { id: string; nombre: string }

export function UsuarioEditForm({
  usuario,
  roles,
}: {
  usuario: {
    id: string
    nombre: string
    rut: string | null
    activo: boolean
    rolId: string | null
    permisosVistas: string[]
  }
  roles: RolOpt[]
}) {
  const router = useRouter()
  const [nombre, setNombre] = useState(usuario.nombre)
  const [rut, setRut] = useState(usuario.rut ?? '')
  const [activo, setActivo] = useState(usuario.activo)
  const [rolId, setRolId] = useState(usuario.rolId ?? '')
  const [permisos, setPermisos] = useState<Set<string>>(new Set(usuario.permisosVistas))
  const [password, setPassword] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const rolNombre = roles.find((r) => r.id === rolId)?.nombre?.toLowerCase() ?? ''
  const esAdmin = rolNombre === 'admin'

  function togglePerm(id: string) {
    setPermisos((prev) => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  async function guardar() {
    setErr(null)
    setLoading(true)
    try {
      await updateUsuarioAdmin({
        id: usuario.id,
        nombre,
        rut,
        activo,
        rolId: rolId || null,
        permisosVistas: Array.from(permisos),
        password: password.trim() || undefined,
      })
      setPassword('')
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al guardar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {err && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {err}
        </div>
      )}

      <Tabs defaultValue="datos">
        <TabsList>
          <TabsTrigger value="datos">Datos</TabsTrigger>
          <TabsTrigger value="permisos">Permisos de vista</TabsTrigger>
        </TabsList>

        <TabsContent value="datos" className="mt-6 space-y-4 rounded-xl border bg-card p-6 shadow-sm">
          <div className="space-y-2">
            <Label>Nombre</Label>
            <Input value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>RUT</Label>
            <Input value={rut} onChange={(e) => setRut(e.target.value)} className="font-mono" />
          </div>
          <div className="space-y-2">
            <Label>Rol</Label>
            <Select value={rolId || '__none__'} onValueChange={(v) => setRolId(v === '__none__' ? '' : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Sin rol" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Sin rol</SelectItem>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="activo"
              checked={activo}
              onChange={(e) => setActivo(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            <Label htmlFor="activo" className="font-normal">
              Usuario activo
            </Label>
          </div>
          <div className="space-y-2">
            <Label>Nueva contraseña (opcional)</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Dejar vacío para no cambiar"
              autoComplete="new-password"
            />
            <p className="text-xs text-muted-foreground">Mínimo 6 caracteres si completa el campo.</p>
          </div>
        </TabsContent>

        <TabsContent value="permisos" className="mt-6 space-y-6">
          {esAdmin ? (
            <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-foreground">
              Este usuario tiene rol <strong>admin</strong>: tiene acceso a todo el sistema y a maestros. Los
              permisos por vista no se aplican hasta que el rol deje de ser administrador; puede guardarlos igual
              para cuando cambie de rol.
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Marque las vistas a las que puede acceder. Sin permisos solo podrá ver el inicio del panel. El inicio{' '}
              <code className="rounded bg-muted px-1">/dashboard</code> está permitido para todos los usuarios
              activos.
            </p>
          )}

          <div className="space-y-6 rounded-xl border bg-card p-6 shadow-sm">
            {PERMISSION_GROUPS.map((g) => (
              <div key={g.title}>
                <h3 className="mb-3 text-sm font-semibold text-foreground">{g.title}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {g.items.map((it) => (
                    <label
                      key={it.id}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border border-transparent px-2 py-2 hover:bg-muted/50"
                    >
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 rounded border-input"
                        checked={permisos.has(it.id)}
                        onChange={() => togglePerm(it.id)}
                      />
                      <span className="text-sm leading-tight">{it.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <div className="flex gap-2">
        <Button type="button" onClick={() => void guardar()} disabled={loading}>
          {loading ? 'Guardando…' : 'Guardar cambios'}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push('/dashboard/usuarios')}>
          Volver al listado
        </Button>
      </div>
    </div>
  )
}
