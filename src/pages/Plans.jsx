import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Tag, Plus, Pencil } from 'lucide-react';
import { api } from '@/api/client';
import { useRefreshSignal } from '@/hooks/useRefreshSignal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import PlanDialog from '@/components/PlanDialog';
import { formatINR } from '@/lib/format';

const Plans = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  // null = dialog closed, {} = creating a new plan, plan object = editing
  const [editingPlan, setEditingPlan] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { plans } = await api.get('/owner/plans');
      setPlans(plans);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRefreshSignal(load);

  const togglePlan = async (plan) => {
    try {
      const data = await api.patch(`/owner/plans/${plan.id}`, { is_active: !plan.is_active });
      setPlans((list) => list.map((p) => (p.id === plan.id ? { ...p, is_active: !plan.is_active } : p)));
      toast.success(data.message);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Plans</h2>
          <p className="text-sm text-muted-foreground">
            {plans.length} plan{plans.length === 1 ? '' : 's'} — shown on the pricing and subscription pages
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setEditingPlan({})}>
          <Plus className="h-4 w-4" /> New plan
        </Button>
      </div>

      <Card className="border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">All plans</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-6">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead className="text-center">Sites</TableHead>
                    <TableHead className="text-center">Max users</TableHead>
                    <TableHead>Features</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="py-14 text-center text-sm text-muted-foreground">
                        <Tag className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                        No plans yet — create one to show it on the pricing page.
                      </TableCell>
                    </TableRow>
                  )}
                  {plans.map((plan) => (
                    <TableRow key={plan.id}>
                      <TableCell>
                        <p className="font-medium">{plan.name}</p>
                        <p className="text-xs text-muted-foreground">{plan.code}</p>
                      </TableCell>
                      <TableCell className="text-sm">{formatINR(plan.price_inr)}/mo</TableCell>
                      <TableCell className="text-center text-sm">
                        {Number(plan.site_limit) >= 999999 ? 'Unlimited' : plan.site_limit}
                      </TableCell>
                      <TableCell className="text-center text-sm">
                        {plan.max_users == null ? 'Unlimited' : plan.max_users}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {plan.features?.length || 0} feature{plan.features?.length === 1 ? '' : 's'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <button type="button" onClick={() => togglePlan(plan)}>
                          {plan.is_active
                            ? <Badge variant="outline" className="border-emerald-300 text-emerald-600">Active</Badge>
                            : <Badge variant="outline" className="border-red-300 text-red-600">Inactive</Badge>}
                        </button>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setEditingPlan(plan)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {editingPlan && (
        <PlanDialog
          plan={editingPlan.id ? editingPlan : null}
          onClose={() => setEditingPlan(null)}
          onDone={() => { setEditingPlan(null); load(); }}
        />
      )}
    </div>
  );
};

export default Plans;
