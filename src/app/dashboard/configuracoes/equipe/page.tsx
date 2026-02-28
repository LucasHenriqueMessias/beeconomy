import WorkspacesManager from '@/components/WorkspacesManager';
import DashboardLayout from '@/components/DashboardLayout';

export default function WorkspacesPage() {
    return (
        <DashboardLayout>
            <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
                <WorkspacesManager />
            </div>
        </DashboardLayout>
    );
}
