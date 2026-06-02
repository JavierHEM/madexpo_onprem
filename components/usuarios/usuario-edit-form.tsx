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
import { createUsuarioAdmin, updateUsuarioAdmin } from '@/lib/actions/usuarios'
import { PERMISSION_GROUPS } from '@/lib/permissions'

type RolOpt = { id: string; nombre: string; label?: string }

type UsuarioFormData = {
  id: string
  nombre: string
  rut: string | null
  activo: boolean
  rolId: string | null
  permisosVistas: string[]
}

export function UsuarioEditForm({
  roles,
  mode = 'edit',
  usuario,
}: {
  roles: RolOpt[]
  mode?: 'create' | 'edit'
  usuario?: UsuarioFormData
}) {
  const isCreate = mode === 'create'
  const router = useRouter()
  const [nombre, setNombre] = useState(usuario?.nombre ?? '')
  const [rut, setRut] = useState(usuario?.rut ?? '')
  const [activo, setActivo] = useState(usuario?.activo ?? true)
  const [rolId, setRolId] = useState(usuario?.rolId ?? '')
  const [permisos, setPermisos] = useState<Set<string>>(new Set(usuario?.permisosVistas ?? []))
  const [password, setPassword] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const rolNombre = roles.find((r) => r.id === rolId)?.nombre?.toLowerCase() ?? ''
  const esAdmin = rolNombre === 'admin'
  const esViewer = rolNombre === 'viewer'
  const esOperator = rolNombre === 'operator'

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
    if (isCreate && !rolId) {
      setErr('Seleccione un rol (admin, viewer u operator).')
      return
    }
    setLoading(true)
    try {
      if (isCreate) {
        const { id } = await createUsuarioAdmin({
          nombre,
          rut,
          activo,
          rolId: rolId || null,
          permisosVistas: Array.from(permisos),
          password,
        })
        router.push(`/dashboard/usuarios/${id}`)
        router.refresh()
        return
      }

      if (!usuario) throw new Error('Usuario no definido')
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
            <Input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>RUT</Label>
            <Input
              value={rut}
              onChange={(e) => setRut(e.target.value)}
              className="font-mono"
              placeholder="12345678-9"
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Rol</Label>
            <Select
              value={rolId || '__none__'}
              onValueChange={(v) => setRolId(v === '__none__' ? '' : v)}
            >
              <SelectTrigger className="w-full sm:max-w-md">
                <SelectValue placeholder={isCreate ? 'Seleccione un rol' : 'Sin rol'} />
              </SelectTrigger>
              <SelectContent>
                {!isCreate ? <SelectItem value="__none__">Sin rol</SelectItem> : null}
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.label ?? r.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isCreate ? (
              <p className="text-xs text-muted-foreground">
                Administrador, viewer (solo lectura) u operator (permisos por vista).
              </p>
            ) : null}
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
            <Label>{isCreate ? 'Contraseña' : 'Nueva contraseña (opcional)'}</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isCreate ? 'Mínimo 6 caracteres' : 'Dejar vacío para no cambiar'}
              autoComplete="new-password"
              required={isCreate}
            />
            <p className="text-xs text-muted-foreground">
              {isCreate ? 'Obligatoria al crear el usuario (mínimo 6 caracteres).' : 'Mínimo 6 caracteres si completa el campo.'}
            </p>
          </div>
        </TabsContent>

        <TabsContent value="permisos" className="mt-6 space-y-6">
          {esAdmin ? (
            <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-foreground">
              Este usuario tiene rol <strong>admin</strong>: tiene acceso a todo el sistema y a maestros. Los
              permisos por vista no se aplican hasta que el rol deje de ser administrador; puede guardarlos igual
              para cuando cambie de rol.
            </div>
          ) : esViewer ? (
            <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-foreground">
              Rol <strong>viewer</strong>: acceso a todas las vistas operativas en modo{' '}
              <strong>solo lectura</strong> (no puede crear ni editar). Puede usar{' '}
              <strong>Ver inventarios</strong>. No accede a maestros. Los permisos por vista no aplican.
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {esOperator ? (
                <>
                  Rol <strong>operator</strong>: marque las vistas donde puede ver y editar. El historial{' '}
                  <strong>Ver inventarios</strong> queda reservado para admin y viewer; con permiso{' '}
                  <strong>Inventario</strong> puede hacer toma de inventario.
                </>
              ) : (
                <>
                  Marque las vistas a las que puede acceder. Sin permisos solo podrá ver el inicio del panel.
                </>
              )}{' '}
              El inicio <code className="rounded bg-muted px-1">/dashboard</code> está permitido para todos los
              usuarios activos.
            </p>
          )}

          <div
            className={
              esAdmin || esViewer
                ? 'hidden'
                : 'space-y-6 rounded-xl border bg-card p-6 shadow-sm'
            }
          >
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
          {loading ? 'Guardando…' : isCreate ? 'Crear usuario' : 'Guardar cambios'}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push('/dashboard/usuarios')}>
          Volver al listado
        </Button>
      </div>
    </div>
  )
}
