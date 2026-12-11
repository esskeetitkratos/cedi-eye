import { Link } from 'react-router-dom';
import { EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/States';
import { Page } from '@/components/Common';

export default function NotFoundPage() {
  return (
    <Page>
      <Card className="mx-auto mt-10 max-w-lg">
        <EmptyState
          icon={EyeOff}
          title="Nothing to see here"
          message="This page does not exist. The market is still open, though."
          action={
            <Button asChild>
              <Link to="/">Back to the market</Link>
            </Button>
          }
        />
      </Card>
    </Page>
  );
}
