import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ThemePreference } from "@shared/ipc";
import { toast } from "@/components/ui/toast";

const THEME_PREFERENCE_KEY = ["theme-preference"];

export function useThemePreference() {
  const queryClient = useQueryClient();

  const query = useQuery({
    networkMode: "always",
    queryFn: () => window.lume.getThemePreference(),
    queryKey: THEME_PREFERENCE_KEY,
    staleTime: Infinity,
  });

  const mutation = useMutation({
    mutationFn: (theme: ThemePreference) => window.lume.setThemePreference(theme),
    networkMode: "always",
    onError: (error, _theme, previous) => {
      queryClient.setQueryData(THEME_PREFERENCE_KEY, previous);
      toast.add({ description: error.message, title: "Couldn’t change theme", type: "error" });
    },
    onMutate: (theme) => {
      const previous = queryClient.getQueryData<ThemePreference>(THEME_PREFERENCE_KEY);
      queryClient.setQueryData(THEME_PREFERENCE_KEY, theme);

      return previous;
    },
  });

  return { setTheme: mutation.mutate, theme: query.data };
}
