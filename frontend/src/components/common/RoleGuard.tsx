import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { canManageUserCredentials, isExecutiveMember } from '../../utils/accessControl';
import { ShieldX } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface RoleGuardProps {
  allowedRoles: ('ADMIN' | 'MANAGER' | 'VIEWER')[];
  executiveOnly?: boolean;
  saiBabuOnly?: boolean;
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  allowedRoles,
  executiveOnly = false,
  saiBabuOnly = false,
  children,
}) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  if (isLoading) {
    return null;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (executiveOnly && !isExecutiveMember(user)) {
    return <Navigate to="/" replace />;
  }

  if (saiBabuOnly && !canManageUserCredentials(user)) {
    return <Navigate to="/" replace />;
  }

  const userRole = (user.role || 'VIEWER').toUpperCase() as 'ADMIN' | 'MANAGER' | 'VIEWER';

  if (!allowedRoles.includes(userRole)) {
    return (
      <div className="min-h-[55vh] flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-8 text-center flex flex-col items-center space-y-4">
          <div className="w-14 h-14 rounded-pill bg-status-danger-bg text-status-danger flex items-center justify-center">
            <ShieldX className="w-7 h-7" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-[24px] leading-[32px] font-normal text-text">Access Restricted</h2>
            <p className="text-[14px] leading-[22px] text-muted mt-1.5 max-w-sm">
              Your current role (<strong className="text-text font-medium">{userRole}</strong>) does not have permission to view or manage this section.
            </p>
          </div>
          <Button variant="primary" size="md" onClick={() => navigate('/')}>
            Return to Dashboard
          </Button>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
};
