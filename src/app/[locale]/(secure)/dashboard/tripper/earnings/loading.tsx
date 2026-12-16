import Section from "@/components/layout/Section";
import { Skeleton } from "@/components/ui/Skeleton";

export default function TripperEarningsLoading() {
  return (
    <Section>
      <div aria-busy="true" className="space-y-6" data-component="TripperEarningsLoading">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-56" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton className="h-36 rounded-2xl" key={i} />
          ))}
        </div>
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton className="h-32 rounded-xl" key={i} />
          ))}
        </div>
      </div>
    </Section>
  );
}
